using API.Hubs;
using API.Services;
using BusinessLayer.Services;
using Core.Interfaces;
using EFCore.Data;
using EFCore.Repositories;
using API.Extensions;
using Microsoft.EntityFrameworkCore;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.HttpOverrides;
using Microsoft.IdentityModel.Tokens;
using System.Net.Sockets;
using System.Security.Claims;
using System.Text;
using System.Threading.RateLimiting;

var builder = WebApplication.CreateBuilder(args);

// Fail fast: bez ispravnog JWT ključa aplikacija ne smije ni da se pokrene
var jwtKey = builder.Configuration["Jwt:Key"];
if (string.IsNullOrWhiteSpace(jwtKey) || Encoding.UTF8.GetByteCount(jwtKey) < 32
    // Lokalno (Development) je primjer iz appsettings.json dozvoljen, u produkciji nikako
    || (!builder.Environment.IsDevelopment() && jwtKey.Contains("CHANGE_ME", StringComparison.OrdinalIgnoreCase)))
{
    // Javno poznata vrijednost iz primjera bi omogućila lažiranje admin tokena
    throw new InvalidOperationException(
        "Jwt:Key nije podešen, prekratak je (potrebno je najmanje 32 bajta) ili je ostao primjer \"CHANGE_ME...\".");
}

// Nijedan zahtjev aplikacije nije veći od par KB; veliko tijelo zahtjeva je samo opterećenje (default je 30 MB)
builder.WebHost.ConfigureKestrel(options => options.Limits.MaxRequestBodySize = 1024 * 1024);

// Add services to the container.
builder.Services.AddDbContext<AppDbContext>(options =>
    options.UseSqlServer(
        builder.Configuration.GetConnectionString("DefaultConnection"),
        sql => sql.EnableRetryOnFailure(5, TimeSpan.FromSeconds(10), null)
    ));

// Register repositories
builder.Services.AddScoped<IUserRepository, UserRepository>();
builder.Services.AddScoped<INastavnikRepository, NastavnikRepository>();
builder.Services.AddScoped<IPredmetRepository, PredmetRepository>();
builder.Services.AddScoped<IRecenzijaRepository, RecenzijaRepository>();
builder.Services.AddScoped<IRezervacijaRepository, RezervacijaRepository>();
builder.Services.AddScoped<IPorukaRepository, PorukaRepository>();
builder.Services.AddScoped<IPushSubscriptionRepository, PushSubscriptionRepository>();
builder.Services.AddScoped<IRefreshTokenRepository, RefreshTokenRepository>();
builder.Services.AddScoped<ITransactionRunner, TransactionRunner>();
builder.Services.AddScoped<IAuthCodeRepository, AuthCodeRepository>();

// Register services
builder.Services.AddMemoryCache();
builder.Services.Configure<SmtpSettings>(builder.Configuration.GetSection("Smtp"));
builder.Services.AddScoped<IEmailService, EmailService>();
builder.Services.AddScoped<IUserService, UserService>();
builder.Services.AddScoped<INastavnikService, NastavnikService>();
builder.Services.AddScoped<IPredmetService, PredmetService>();
builder.Services.AddScoped<IRecenzijaService, RecenzijaService>();
builder.Services.AddScoped<IRezervacijaService, RezervacijaService>();
builder.Services.AddScoped<IPorukaService, PorukaService>();
builder.Services.AddScoped<ITokenService, JwtTokenService>();
builder.Services.AddScoped<PushNotificationService>();
builder.Services.AddScoped<ObavjestenjaService>();
// Svakih 5 minuta: istekli zahtjevi (sat vremena prije časa) i automatski završeni časovi
builder.Services.AddHostedService<RezervacijeRokoviService>();
// Jednom u nekoliko sati: brisanje isteklih refresh tokena i kodova
builder.Services.AddHostedService<CiscenjeBazeService>();

builder.Services.Configure<JwtSettings>(builder.Configuration.GetSection("Jwt"));

builder.Services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme)
    .AddJwtBearer(options =>
    {
        var jwt = builder.Configuration.GetSection("Jwt");

        options.TokenValidationParameters = new TokenValidationParameters
        {
            ValidateIssuerSigningKey = true,
            IssuerSigningKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(jwtKey)),
            ValidateIssuer = true,
            ValidateAudience = true,
            ValidIssuer = jwt.GetValue<string>("Issuer"),
            ValidAudience = jwt.GetValue<string>("Audience"),
            ValidateLifetime = true,
            ClockSkew = TimeSpan.FromMinutes(1)
        };

        options.Events = new JwtBearerEvents
        {
            OnMessageReceived = context =>
            {
                var accessToken = context.Request.Query["access_token"];
                var path = context.HttpContext.Request.Path;

                if (!string.IsNullOrWhiteSpace(accessToken) &&
                    path.StartsWithSegments("/hubs/poruke"))
                {
                    context.Token = accessToken;
                }

                return Task.CompletedTask;
            }
        };
    });
builder.Services.AddAuthorization();
builder.Services.AddSignalR();

builder.Services.AddControllers()
    .AddJsonOptions(options =>
    {
        options.JsonSerializerOptions.ReferenceHandler = System.Text.Json.Serialization.ReferenceHandler.IgnoreCycles;
        options.JsonSerializerOptions.DefaultIgnoreCondition = System.Text.Json.Serialization.JsonIgnoreCondition.WhenWritingNull;
        // Vremena iz baze uvijek kao UTC sa "Z" (inače ih browser čita kao lokalna)
        options.JsonSerializerOptions.Converters.Add(new UtcDateTimeConverter());
    });

// Greške koje nisu obrađene vraćaju standardni ProblemDetails (bez stack trace-a u produkciji);
// poslovne greške i dupli upis (unique indeks) postaju 400/409 umjesto 500
builder.Services.AddExceptionHandler<ApiExceptionHandler>();
builder.Services.AddProblemDetails();

// API stoji iza Caddy reverse proxy-ja: bez ovoga aplikacija vidi IP Caddy kontejnera
// umjesto IP adrese korisnika, i misli da je zahtjev HTTP umjesto HTTPS.
// API port je vezan samo na 127.0.0.1 i docker mrežu, pa zaglavlja može poslati samo Caddy.
builder.Services.Configure<ForwardedHeadersOptions>(options =>
{
    options.ForwardedHeaders = ForwardedHeaders.XForwardedFor | ForwardedHeaders.XForwardedProto;
    options.KnownNetworks.Clear();
    options.KnownProxies.Clear();
});

// Ograničenje broja zahtjeva po IP adresi za osjetljive auth endpointe
builder.Services.AddRateLimiter(options =>
{
    options.RejectionStatusCode = StatusCodes.Status429TooManyRequests;
    options.OnRejected = async (context, cancellationToken) =>
    {
        context.HttpContext.Response.ContentType = "text/plain; charset=utf-8";
        await context.HttpContext.Response.WriteAsync(
            "Previše zahtjeva. Pokušajte ponovo malo kasnije.", cancellationToken);
    };
    static string Ip(HttpContext ctx) => IpKljuc.Za(ctx);

    options.AddPolicy(RateLimitPolicies.Auth, httpContext =>
        RateLimitPartition.GetFixedWindowLimiter(
            Ip(httpContext),
            _ => new FixedWindowRateLimiterOptions
            {
                PermitLimit = 30,
                Window = TimeSpan.FromMinutes(1),
                QueueLimit = 0
            }));

    // Verifikacioni kod na adresu iz zahtjeva. 20 na sat ostavlja mjesta za školu/kafić
    // gdje se više ljudi registruje sa iste adrese, a napadaču treba mnogo adresa za veći broj emailova.
    options.AddPolicy(RateLimitPolicies.Email, httpContext =>
        RateLimitPartition.GetFixedWindowLimiter(
            Ip(httpContext),
            _ => new FixedWindowRateLimiterOptions
            {
                PermitLimit = 20,
                Window = TimeSpan.FromHours(1),
                QueueLimit = 0
            }));

    // Reset lozinke ima svoj limit, da spam verifikacionih kodova ne blokira i reset
    options.AddPolicy(RateLimitPolicies.Reset, httpContext =>
        RateLimitPartition.GetFixedWindowLimiter(
            Ip(httpContext),
            _ => new FixedWindowRateLimiterOptions
            {
                PermitLimit = 10,
                Window = TimeSpan.FromHours(1),
                QueueLimit = 0
            }));

    // Slanje poruka: po korisniku (zato UseRateLimiter ide poslije UseAuthentication)
    options.AddPolicy(RateLimitPolicies.Poruke, httpContext =>
        RateLimitPartition.GetFixedWindowLimiter(
            httpContext.User.FindFirstValue(ClaimTypes.NameIdentifier) is string userId
                ? $"user:{userId}"
                : $"ip:{Ip(httpContext)}",
            _ => new FixedWindowRateLimiterOptions
            {
                PermitLimit = 30,
                Window = TimeSpan.FromMinutes(1),
                QueueLimit = 0
            }));

    // Javna lista nastavnika (anonimni pristup)
    options.AddPolicy(RateLimitPolicies.Javno, httpContext =>
        RateLimitPartition.GetFixedWindowLimiter(
            Ip(httpContext),
            _ => new FixedWindowRateLimiterOptions
            {
                PermitLimit = 120,
                Window = TimeSpan.FromMinutes(1),
                QueueLimit = 0
            }));
});

builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSwaggerGen();
builder.Services.AddCors(options =>
{
    options.AddPolicy("Frontend", policy =>
    {
        var origins = builder.Configuration.GetSection("Cors:AllowedOrigins").Get<string[]>();
        if (origins != null && origins.Length > 0)
        {
            policy.WithOrigins(origins);
        }
        else
        {
            policy.WithOrigins("http://localhost:4200");
        }
        policy.AllowAnyHeader().AllowAnyMethod();
    });
});

var app = builder.Build();

using (var scope = app.Services.CreateScope())
{
    var context = scope.ServiceProvider.GetRequiredService<AppDbContext>();

    try
    {
        context.Database.Migrate();
        if (app.Environment.IsDevelopment())
        {
            EFCore.Data.SeedData.Initialize(context);
            EFCore.Data.SeedData.SeedAdmin(context, builder.Configuration["SeedAdmin:Password"]);
        }
    }
    catch (Exception ex)
    {
        app.Logger.LogCritical(ex, "Migracija ili seed baze nije uspio.");

        // U produkciji se ne pokrećemo nad pogrešnom šemom baze — bolje da deploy jasno padne
        if (!app.Environment.IsDevelopment())
            throw;
    }
}

app.UseForwardedHeaders();

if (!app.Environment.IsDevelopment())
{
    app.UseExceptionHandler();
}

// Configure the HTTP request pipeline.
if (app.Environment.IsDevelopment())
{
    app.UseSwagger();
    app.UseSwaggerUI();
}

app.UseCors("Frontend");
app.UseHttpsRedirection();

app.UseAuthentication();
// Poslije autentifikacije, da limit za poruke može da se računa po korisniku
app.UseRateLimiter();
app.UseAuthorization();

app.MapControllers();
app.MapHub<PorukeHub>("/hubs/poruke");
app.MapGet("/", () => Results.Ok("API is running"));

app.Run();
