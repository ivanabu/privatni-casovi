using API.Extensions;
using API.Services;
using Core.Entities;
using Core.Interfaces;
using Core.Security;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.Extensions.Caching.Memory;
using System.ComponentModel.DataAnnotations;

namespace API.Controllers;

[ApiController]
[Route("api/[controller]")]
public class AuthController : ControllerBase
{
    private readonly IUserRepository _userRepository;
    private readonly ITokenService _tokenService;
    private readonly IEmailService _emailService;
    // Memorija se koristi samo za kratke zaštite (cooldown, brojač neuspjelih prijava);
    // kodovi i tokeni su u bazi (IAuthCodeRepository) da bi preživjeli restart
    private readonly IMemoryCache _cache;
    private readonly IAuthCodeRepository _authCodes;
    private readonly IRefreshTokenRepository _refreshTokenRepository;
    private readonly ILogger<AuthController> _logger;
    private readonly IWebHostEnvironment _env;
    private readonly IConfiguration _configuration;

    public AuthController(IUserRepository userRepository, ITokenService tokenService,
        IEmailService emailService, IMemoryCache cache,
        IAuthCodeRepository authCodes,
        IRefreshTokenRepository refreshTokenRepository,
        ILogger<AuthController> logger,
        IWebHostEnvironment env,
        IConfiguration configuration)
    {
        _userRepository = userRepository;
        _tokenService = tokenService;
        _emailService = emailService;
        _cache = cache;
        _authCodes = authCodes;
        _refreshTokenRepository = refreshTokenRepository;
        _logger = logger;
        _env = env;
        _configuration = configuration;
    }

    // Ograničenja protiv brute-force napada i spama
    private const int MaxCodeAttempts = 5;
    private const int MaxLoginFailures = 10;
    private static readonly TimeSpan LoginLockout = TimeSpan.FromMinutes(15);
    private static readonly TimeSpan EmailCooldown = TimeSpan.FromSeconds(60);
    private const int MinPasswordLength = 6;
    private const int MaxPasswordLength = 128;
    private const int MaxEmailLength = 256;
    private const int MaxNameLength = 100;
    private const int MaxTelefonLength = 30;
    private const int MaxGradLength = 100;

    // Gornja granica auth emailova na sat za cijelu aplikaciju, da zloupotreba ne potroši kvotu
    // email naloga. Verifikacija i reset imaju ODVOJENE budžete: spam verifikacionih kodova na
    // izmišljene adrese tako ne može da blokira reset lozinke postojećim korisnicima.
    private const int MaxVerifikacionihEmailovaPoSatu = 150;
    private const int MaxResetEmailovaPoSatu = 60;
    // Jedan nalog: najviše 3 reset emaila na sat (i najviše jedan u minuti)
    private const int MaxResetaPoNaloguPoSatu = 3;

    private sealed class FailureCounter
    {
        public int Count;
    }

    [HttpPost("send-verification")]
    [EnableRateLimiting(RateLimitPolicies.Email)]
    public async Task<IActionResult> SendVerification([FromBody] SendVerificationRequest dto)
    {
        var email = dto.Email?.Trim().ToLower();
        if (string.IsNullOrWhiteSpace(email))
            return BadRequest("Email je obavezan.");
        if (email.Length > MaxEmailLength)
            return BadRequest("Email adresa je predugačka.");

        if (!TryStartCooldown($"email_verify_cooldown_{email}"))
            return StatusCode(StatusCodes.Status429TooManyRequests, "Sačekajte minut prije novog slanja koda.");

        var existing = await _userRepository.GetByEmailAsync(email);
        if (existing != null)
            return Conflict("Email adresa je već registrovana.");

        if (!TryReserveAuthEmail("verifikacija", MaxVerifikacionihEmailovaPoSatu))
            return StatusCode(StatusCodes.Status503ServiceUnavailable, "Slanje emailova je trenutno zauzeto. Pokušajte ponovo za sat vremena.");

        // Kriptografski siguran generator (Random.Shared je predvidljiv)
        // 6 cifara: uz 5 pokušaja po kodu i novi kod svakog minuta, pogađanje 4-cifrenog
        // koda je bilo izvodljivo za par sati (1 / 1 000 000 po pokušaju je zanemarljivo)
        var code = System.Security.Cryptography.RandomNumberGenerator.GetInt32(100000, 1000000).ToString();
        await _authCodes.SaveAsync(AuthCodePurpose.EmailVerification, email, TokenHasher.Hash(code), TimeSpan.FromMinutes(10));

        try
        {
            await _emailService.SendVerificationCodeAsync(email, code);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Slanje verifikacionog koda nije uspjelo za {Email}", email);
            return StatusCode(500, "Greška pri slanju emaila. Pokušajte ponovo kasnije.");
        }

        return Ok();
    }

    [HttpPost("verify-code")]
    [EnableRateLimiting(RateLimitPolicies.Auth)]
    public async Task<IActionResult> VerifyCode([FromBody] VerifyCodeRequest dto)
    {
        var email = dto.Email?.Trim().ToLower();
        if (string.IsNullOrWhiteSpace(email) || string.IsNullOrWhiteSpace(dto.Code))
            return BadRequest("Email i kod su obavezni.");

        var entry = await _authCodes.GetActiveAsync(AuthCodePurpose.EmailVerification, email);
        if (entry is null)
            return BadRequest("Nevažeći ili istekli kod.");

        // Pokušaj se troši atomično PRIJE poređenja: i paralelni zahtjevi ukupno dobijaju
        // najviše MaxCodeAttempts poređenja (ranije su mogli da zaobiđu brojač)
        if (!await _authCodes.TryUseAttemptAsync(entry.Id, MaxCodeAttempts))
        {
            await _authCodes.DeleteAsync(AuthCodePurpose.EmailVerification, email);
            return BadRequest("Previše pogrešnih pokušaja. Zatražite novi kod.");
        }

        if (!TokenHasher.FixedTimeEquals(entry.CodeHash, TokenHasher.Hash(dto.Code.Trim())))
        {
            if (entry.Attempts + 1 >= MaxCodeAttempts)
            {
                // Iskorišten zadnji pokušaj — kod se poništava, mora se tražiti novi
                await _authCodes.DeleteAsync(AuthCodePurpose.EmailVerification, email);
                return BadRequest("Previše pogrešnih pokušaja. Zatražite novi kod.");
            }
            return BadRequest("Nevažeći ili istekli kod.");
        }

        // Kod se mijenja kratkotrajnom oznakom "email potvrđen", da bi registracija mogla da se završi
        await _authCodes.DeleteAsync(AuthCodePurpose.EmailVerification, email);
        await _authCodes.SaveAsync(AuthCodePurpose.EmailVerified, email, TokenHasher.Hash(email), TimeSpan.FromMinutes(15));
        return Ok();
    }

    [HttpPost("register")]
    [EnableRateLimiting(RateLimitPolicies.Auth)]
    public async Task<ActionResult<AuthResponse>> Register(RegisterRequest dto)
    {
        var email = dto.Email?.Trim().ToLower();
        if (string.IsNullOrWhiteSpace(email) ||
            string.IsNullOrWhiteSpace(dto.Password) ||
            string.IsNullOrWhiteSpace(dto.Ime) ||
            string.IsNullOrWhiteSpace(dto.Prezime))
        {
            return BadRequest("Polja ime, prezime, email i lozinka su obavezna.");
        }

        if (dto.Password.Length < MinPasswordLength)
            return BadRequest($"Lozinka mora imati minimum {MinPasswordLength} karaktera.");
        if (dto.Password.Length > MaxPasswordLength)
            return BadRequest($"Lozinka može imati najviše {MaxPasswordLength} karaktera.");
        if (email.Length > MaxEmailLength ||
            dto.Ime.Trim().Length > MaxNameLength ||
            dto.Prezime.Trim().Length > MaxNameLength ||
            dto.Telefon?.Trim().Length > MaxTelefonLength ||
            dto.Grad?.Trim().Length > MaxGradLength ||
            dto.DioGrada?.Trim().Length > MaxGradLength)
        {
            return BadRequest("Neko od polja je predugačko.");
        }

        // Samo ucenik ili nastavnik — nikad admin preko javne registracije
        var uloga = (dto.Uloga ?? Roles.Ucenik).ToLower().Trim();
        if (!Roles.IsSelfAssignable(uloga))
            return BadRequest("Nedozvoljena uloga.");

        var existing = await _userRepository.GetByEmailAsync(email);
        if (existing != null)
        {
            return Conflict("Email adresa je već registrovana.");
        }

        if (await _authCodes.GetActiveAsync(AuthCodePurpose.EmailVerified, email) is null)
        {
            return BadRequest("Email adresa nije verifikovana.");
        }
        await _authCodes.DeleteAsync(AuthCodePurpose.EmailVerified, email);

        PasswordHasher.CreateHash(dto.Password, out var hash, out var salt);

        var user = new User
        {
            Email = email,
            Ime = dto.Ime.Trim(),
            Prezime = dto.Prezime.Trim(),
            Uloga = uloga,
            Grad = dto.Grad?.Trim(),
            DioGrada = dto.DioGrada?.Trim(),
            Telefon = dto.Telefon?.Trim(),
            // Avatar je samo link do slike (ne sama slika); sve ostalo se ignoriše
            Avatar = JeIspravanAvatarLink(dto.Avatar) ? dto.Avatar!.Trim() : null,
            PasswordHash = hash,
            PasswordSalt = salt,
            CreatedAt = DateTime.UtcNow
        };

        var created = await _userRepository.CreateAsync(user);
        var accessToken = _tokenService.CreateAccessToken(created);
        var refreshToken = await IssueRefreshTokenAsync(created.Id);

        return Ok(new AuthResponse
        {
            Token = accessToken,
            RefreshToken = refreshToken,
            User = MapUser(created)
        });
    }

    [HttpPost("login")]
    [EnableRateLimiting(RateLimitPolicies.Auth)]
    public async Task<ActionResult<AuthResponse>> Login(LoginRequest dto)
    {
        var email = dto.Email?.Trim().ToLower();
        if (string.IsNullOrWhiteSpace(email) || string.IsNullOrWhiteSpace(dto.Password))
        {
            return BadRequest("Email i lozinka su obavezni.");
        }

        if (email.Length > MaxEmailLength || dto.Password.Length > MaxPasswordLength)
            return Unauthorized("Pogrešan email ili lozinka.");

        // Brojač po kombinaciji email + IP: napadač ne može tuđi nalog "zaključati" sa svoje adrese
        // (ranije je 10 pogrešnih lozinki od bilo koga blokiralo prijavu i pravom vlasniku)
        var failKey = LoginFailKey(email);
        if (_cache.TryGetValue(failKey, out FailureCounter? failures) && failures!.Count >= MaxLoginFailures)
        {
            return StatusCode(StatusCodes.Status429TooManyRequests,
                "Previše neuspješnih pokušaja prijave. Pokušajte ponovo za 15 minuta.");
        }

        var user = await _userRepository.GetByEmailAsync(email);
        bool lozinkaTacna;
        if (user == null || string.IsNullOrWhiteSpace(user.PasswordHash) || string.IsNullOrWhiteSpace(user.PasswordSalt))
        {
            // Isti posao (i isto trajanje) kao provjera prave lozinke, da se po brzini odgovora
            // ne može zaključiti da li nalog sa tim emailom postoji
            PasswordHasher.SimulateVerify(dto.Password);
            lozinkaTacna = false;
        }
        else
        {
            lozinkaTacna = PasswordHasher.Verify(dto.Password, user.PasswordHash, user.PasswordSalt);
        }

        if (!lozinkaTacna || user == null)
        {
            var counter = _cache.GetOrCreate(failKey, e =>
            {
                e.AbsoluteExpirationRelativeToNow = LoginLockout;
                return new FailureCounter();
            })!;
            Interlocked.Increment(ref counter.Count);
            return Unauthorized("Pogrešan email ili lozinka.");
        }

        _cache.Remove(failKey);

        var accessToken = _tokenService.CreateAccessToken(user);
        var refreshToken = await IssueRefreshTokenAsync(user.Id);

        return Ok(new AuthResponse
        {
            Token = accessToken,
            RefreshToken = refreshToken,
            User = MapUser(user)
        });
    }

    [HttpPost("refresh")]
    public async Task<IActionResult> Refresh([FromBody] RefreshRequest dto)
    {
        if (string.IsNullOrWhiteSpace(dto.RefreshToken))
            return BadRequest("Refresh token je obavezan.");

        var stored = await _refreshTokenRepository.GetByTokenAsync(TokenHasher.Hash(dto.RefreshToken));
        if (stored == null || !stored.IsActive)
            return Unauthorized("Nevažeći ili istekli refresh token.");

        var user = stored.User!;

        // Rotacija: stari token se opoziva USLOVNO (samo ako još nije opozvan). Ako dva zahtjeva
        // istovremeno donesu isti token, samo jedan dobija nove tokene — inače bi ukradeni
        // token paralelnim zahtjevima mogao "umnožiti" sesije.
        if (!await _refreshTokenRepository.TryRevokeAsync(stored.Id))
            return Unauthorized("Nevažeći ili istekli refresh token.");
        var newRefresh = await IssueRefreshTokenAsync(user.Id);

        var newAccess = _tokenService.CreateAccessToken(user);

        return Ok(new TokenPairResponse
        {
            Token = newAccess,
            RefreshToken = newRefresh
        });
    }

    [HttpPost("logout")]
    public async Task<IActionResult> Logout([FromBody] RefreshRequest dto)
    {
        if (!string.IsNullOrWhiteSpace(dto.RefreshToken))
        {
            var stored = await _refreshTokenRepository.GetByTokenAsync(TokenHasher.Hash(dto.RefreshToken));
            if (stored != null && stored.IsActive)
                await _refreshTokenRepository.RevokeAsync(stored);
        }
        return Ok();
    }

    [HttpPost("forgot-password")]
    [EnableRateLimiting(RateLimitPolicies.Reset)]
    public async Task<IActionResult> ForgotPassword([FromBody] ForgotPasswordRequest dto)
    {
        var email = dto.Email?.Trim().ToLower();
        if (string.IsNullOrWhiteSpace(email))
            return BadRequest("Email je obavezan.");

        // Tiho ignorišemo ponovljene zahtjeve (spam zaštita), uz isti odgovor
        if (!TryStartCooldown($"pwd_reset_cooldown_{email}"))
            return Ok();

        // Always return OK to prevent email enumeration
        var user = await _userRepository.GetByEmailAsync(email);
        if (user == null) return Ok();

        // Limiti po NALOGU (ne po upisanom tekstu): ista adresa napisana drugačije (velika slova,
        // "široki" znakovi) je za bazu isti nalog, pa bi inače zaobišla cooldown i zatrpala žrtvu emailovima
        if (!TryStartCooldown($"pwd_reset_cooldown_user_{user.Id}") ||
            !TryCountPerHour($"pwd_reset_user_{user.Id}", MaxResetaPoNaloguPoSatu))
            return Ok();

        if (!TryReserveAuthEmail("reset", MaxResetEmailovaPoSatu))
            return StatusCode(StatusCodes.Status503ServiceUnavailable, "Slanje emailova je trenutno zauzeto. Pokušajte ponovo za sat vremena.");

        // Link se šalje na adresu SAČUVANU u nalogu, ne na onu iz zahtjeva: baza poredi emailove
        // bez obzira na velika/mala slova (i neke specijalne znakove), pa adresa iz zahtjeva može
        // biti drugačija od prave — a link sa tokenom ne smije otići na tuđi sandučić
        var nalogEmail = user.Email.Trim().ToLowerInvariant();

        var token = Convert.ToBase64String(System.Security.Cryptography.RandomNumberGenerator.GetBytes(32));
        // URL-safe encoding
        var safeToken = token.Replace("+", "-").Replace("/", "_").Replace("=", "");
        await _authCodes.SaveAsync(AuthCodePurpose.PasswordReset, nalogEmail, TokenHasher.Hash(safeToken), TimeSpan.FromMinutes(30));

        var frontendUrl = _configuration["FrontendUrl"] ?? "https://www.privatnicasovi.me";
        var resetLink = $"{frontendUrl}/reset-lozinke?token={Uri.EscapeDataString(safeToken)}&email={Uri.EscapeDataString(nalogEmail)}";

        if (_env.IsDevelopment())
        {
            _logger.LogWarning(">>> PASSWORD RESET LINK za {Email}: {Link}", nalogEmail, resetLink);
        }

        try { await _emailService.SendPasswordResetAsync(user.Email, resetLink); }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Slanje reset linka nije uspjelo za {Email}", nalogEmail);
            if (!_env.IsDevelopment())
                return StatusCode(500, "Greška pri slanju emaila. Pokušajte ponovo kasnije.");
            // U dev modu ne blokiramo — link je već logovan gore
        }

        return Ok();
    }

    [HttpPost("reset-password")]
    [EnableRateLimiting(RateLimitPolicies.Auth)]
    public async Task<IActionResult> ResetPassword([FromBody] ResetPasswordRequest dto)
    {
        var email = dto.Email?.Trim().ToLower();
        if (string.IsNullOrWhiteSpace(email) || string.IsNullOrWhiteSpace(dto.Token) || string.IsNullOrWhiteSpace(dto.NewPassword))
            return BadRequest("Sva polja su obavezna.");

        if (dto.NewPassword.Length < MinPasswordLength)
            return BadRequest($"Lozinka mora imati minimum {MinPasswordLength} karaktera.");
        if (dto.NewPassword.Length > MaxPasswordLength)
            return BadRequest($"Lozinka može imati najviše {MaxPasswordLength} karaktera.");

        var resetCode = await _authCodes.GetActiveAsync(AuthCodePurpose.PasswordReset, email);
        if (resetCode is null || !TokenHasher.FixedTimeEquals(resetCode.CodeHash, TokenHasher.Hash(dto.Token)))
            return BadRequest("Nevažeći ili istekli link za reset lozinke.");

        var user = await _userRepository.GetByEmailAsync(email);
        // Token je izdat za tačnu (sačuvanu) adresu naloga
        if (user == null || !string.Equals(user.Email.Trim(), email, StringComparison.OrdinalIgnoreCase))
            return BadRequest("Nevažeći ili istekli link za reset lozinke.");

        PasswordHasher.CreateHash(dto.NewPassword, out var hash, out var salt);
        user.PasswordHash = hash;
        user.PasswordSalt = salt;
        await _userRepository.UpdateAsync(user);

        await _authCodes.DeleteAsync(AuthCodePurpose.PasswordReset, email);
        _cache.Remove(LoginFailKey(email));
        // Revoke all refresh tokens for security
        await _refreshTokenRepository.RevokeAllForUserAsync(user.Id);

        return Ok();
    }

    /// <summary>Kreira refresh token, u bazu upisuje samo njegov hash, a vraća sirovi token klijentu.</summary>
    private async Task<string> IssueRefreshTokenAsync(int userId)
    {
        var refreshToken = _tokenService.CreateRefreshToken(userId);
        var rawToken = refreshToken.Token;
        refreshToken.Token = TokenHasher.Hash(rawToken);
        await _refreshTokenRepository.CreateAsync(refreshToken);
        return rawToken;
    }

    // Isti IP ključ kao rate limiter: za IPv6 cijela /64 mreža, inače bi se promjenom adrese
    // unutar mreže brojač neuspjelih prijava stalno resetovao
    private string LoginFailKey(string email) =>
        $"login_fail_{email}_{IpKljuc.Za(HttpContext)}";

    private sealed class EmailBudget
    {
        public int Count;
    }

    /// <summary>Rezerviše jedno slanje auth emaila date vrste u okviru njenog satnog limita.</summary>
    private bool TryReserveAuthEmail(string vrsta, int limit)
    {
        if (TryCountPerHour($"auth_emails_{vrsta}", limit)) return true;

        _logger.LogWarning("Dostignut satni limit auth emailova ({Vrsta}: {Limit}).", vrsta, limit);
        return false;
    }

    /// <summary>Broji događaje u tekućem satu; vraća false kad bi se prešao limit.</summary>
    private bool TryCountPerHour(string kljuc, int limit)
    {
        var key = $"{kljuc}_{DateTime.UtcNow:yyyyMMddHH}";
        var budget = _cache.GetOrCreate(key, e =>
        {
            e.AbsoluteExpirationRelativeToNow = TimeSpan.FromHours(1);
            return new EmailBudget();
        })!;
        return Interlocked.Increment(ref budget.Count) <= limit;
    }

    private static bool JeIspravanAvatarLink(string? avatar) =>
        !string.IsNullOrWhiteSpace(avatar) &&
        avatar.Length <= 2048 &&
        Uri.TryCreate(avatar.Trim(), UriKind.Absolute, out var uri) &&
        (uri.Scheme == Uri.UriSchemeHttps || uri.Scheme == Uri.UriSchemeHttp);

    /// <summary>Vraća false ako je za ovaj ključ akcija već pokrenuta u posljednjih 60 sekundi.</summary>
    private bool TryStartCooldown(string key)
    {
        if (_cache.TryGetValue(key, out _)) return false;
        _cache.Set(key, true, EmailCooldown);
        return true;
    }

    private static ApiUser MapUser(User user) => new()
    {
        Id = user.Id,
        Email = user.Email,
        Ime = user.Ime,
        Prezime = user.Prezime,
        Uloga = user.Uloga,
        Avatar = user.Avatar,
        Telefon = user.Telefon,
        Grad = user.Grad,
        DioGrada = user.DioGrada,
        CreatedAt = user.CreatedAt
    };
}

public class RegisterRequest
{
    [EmailAddress]
    public string? Email { get; set; }
    public string? Password { get; set; }
    public string? Ime { get; set; }
    public string? Prezime { get; set; }
    public string? Uloga { get; set; }
    public string? Grad { get; set; }
    public string? DioGrada { get; set; }
    public string? Telefon { get; set; }
    public string? Avatar { get; set; }
}

public class LoginRequest
{
    [EmailAddress]
    public string? Email { get; set; }
    public string? Password { get; set; }
}

public class SendVerificationRequest
{
    [EmailAddress]
    public string? Email { get; set; }
}

public class VerifyCodeRequest
{
    [EmailAddress]
    public string? Email { get; set; }
    public string? Code { get; set; }
}

public class AuthResponse
{
    public string Token { get; set; } = string.Empty;
    public string RefreshToken { get; set; } = string.Empty;
    public ApiUser User { get; set; } = null!;
}

public class TokenPairResponse
{
    public string Token { get; set; } = string.Empty;
    public string RefreshToken { get; set; } = string.Empty;
}

public class RefreshRequest
{
    public string? RefreshToken { get; set; }
}

public class ForgotPasswordRequest
{
    [EmailAddress]
    public string? Email { get; set; }
}

public class ResetPasswordRequest
{
    [EmailAddress]
    public string? Email { get; set; }
    public string? Token { get; set; }
    public string? NewPassword { get; set; }
}

public class ApiUser
{
    public int Id { get; set; }
    public string Email { get; set; } = string.Empty;
    public string Ime { get; set; } = string.Empty;
    public string Prezime { get; set; } = string.Empty;
    public string Uloga { get; set; } = string.Empty;
    public string? Avatar { get; set; }
    public string? Telefon { get; set; }
    public string? Grad { get; set; }
    public string? DioGrada { get; set; }
    public DateTime CreatedAt { get; set; }
}
