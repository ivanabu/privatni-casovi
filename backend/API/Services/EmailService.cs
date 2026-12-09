using MailKit.Net.Smtp;
using MailKit.Security;
using MimeKit;
using Microsoft.Extensions.Options;

namespace API.Services;

public class SmtpSettings
{
    public string Host { get; set; } = string.Empty;
    public int Port { get; set; } = 587;
    public string Username { get; set; } = string.Empty;
    public string Password { get; set; } = string.Empty;
    public string FromEmail { get; set; } = string.Empty;
    public string FromName { get; set; } = "Privatni Časovi";
}

public interface IEmailService
{
    Task SendVerificationCodeAsync(string toEmail, string code);
    Task SendReservationRequestAsync(string toEmail, string teacherName, string studentName, string predmet, DateTime datum, string vrijeme, bool online = false);
    Task SendReservationStatusAsync(string toEmail, string teacherName, string studentName, string predmet, DateTime datum, string vrijeme, bool confirmed, bool online = false, string? linkZaCas = null);
    /// <summary>Učeniku: nastavnik je dodao link za online čas (link je već provjeren, OnlineCasLink).</summary>
    Task SendOnlineLinkAsync(string toEmail, string teacherName, string predmet, DateTime datum, string vrijeme, string linkZaCas);
    /// <summary>Nastavniku: online čas počinje za sat vremena, a link za video poziv još nije dodat.</summary>
    Task SendOnlineLinkReminderAsync(string toEmail, string studentName, string predmet, DateTime datum, string vrijeme);
    Task SendPasswordResetAsync(string toEmail, string resetLink);
    /// <summary>
    /// Obavještenje koje admin šalje grupi korisnika (link je već apsolutna adresa).
    /// Sve ide kroz jednu SMTP konekciju; vraća broj poslatih emailova.
    /// </summary>
    /// <param name="primaoci">Adresa i lični link za odjavu od novosti.</param>
    Task<int> SendObavjestenjeAsync(IReadOnlyList<(string Email, string OdjavaLink)> primaoci, string naslov,
        string sadrzaj, string? link, string? linkTekst, TimeSpan pauza, Func<int, Task>? napredak = null);
    Task SendReservationExpiredAsync(string toEmail, string teacherName, string predmet, DateTime datum, string vrijeme, int nastavnikId);
    Task SendReservationCancelledByStudentAsync(string toEmail, string studentName, string predmet, DateTime datum, string vrijeme);
}

public class EmailService : IEmailService
{
    private readonly SmtpSettings _settings;
    private readonly ILogger<EmailService> _logger;
    private readonly IWebHostEnvironment _env;

    public EmailService(IOptions<SmtpSettings> settings, ILogger<EmailService> logger, IWebHostEnvironment env)
    {
        _settings = settings.Value;
        _logger = logger;
        _env = env;
    }

    public async Task SendVerificationCodeAsync(string toEmail, string code)
    {
        if (_env.IsDevelopment() && (string.IsNullOrWhiteSpace(_settings.Username) || _settings.Username.Contains("your-email")))
        {
            _logger.LogWarning("SMTP nije podešen. Verifikacioni kod za {Email}: {Code}", toEmail, code);
            return;
        }

        var message = BuildMessage(toEmail, "Vaš verifikacioni kod – Privatni Časovi",
            $@"<div style='font-family:sans-serif;max-width:480px;margin:auto;padding:32px 24px'>
                    <h2 style='color:#1e3a5f;margin-bottom:8px'>Verifikacija email adrese</h2>
                    <p style='color:#374151;margin-bottom:24px'>Unesite sljedeći kod da biste potvrdili registraciju na platformi <strong>Privatni Časovi</strong>:</p>
                    <div style='background:#f0f4ff;border-radius:12px;padding:24px;text-align:center;margin-bottom:24px'>
                        <span style='font-size:2.8rem;font-weight:800;letter-spacing:14px;color:#2563eb'>{code}</span>
                    </div>
                    <p style='color:#6b7280;font-size:0.85rem'>Kod važi <strong>10 minuta</strong>. Ako niste pokrenuli registraciju, zanemarite ovu poruku.</p>
                </div>");

        await SendAsync(message);
    }

    public async Task SendReservationRequestAsync(string toEmail, string teacherName, string studentName, string predmet, DateTime datum, string vrijeme, bool online = false)
    {
        if (ShouldSkip()) return;

        var subjectStudent = studentName;
        studentName = Encode(studentName);
        predmet = Encode(predmet);
        vrijeme = Encode(vrijeme);

        var datumStr = Core.Time.LokalnoVrijeme.LokalniDatum(datum).ToString("dd.MM.yyyy");
        var message = BuildMessage(toEmail, $"Nova rezervacija – {subjectStudent} – Privatni Časovi",
            $@"<div style='font-family:sans-serif;max-width:480px;margin:auto;padding:32px 24px'>
                <h2 style='color:#1e3a5f;margin-bottom:8px'>Nova rezervacija</h2>
                <p style='color:#374151;margin-bottom:16px'>Učenik/ca <strong>{studentName}</strong> je zakazao/la čas kod vas:</p>
                <div style='background:#f0f4ff;border-radius:12px;padding:18px 20px;margin-bottom:24px'>
                    <p style='margin:0 0 6px;color:#374151'><strong>Predmet:</strong> {predmet}</p>
                    <p style='margin:0 0 6px;color:#374151'><strong>Datum:</strong> {datumStr}</p>
                    <p style='margin:0 0 6px;color:#374151'><strong>Vrijeme:</strong> {vrijeme}</p>
                    <p style='margin:0;color:#374151'><strong>Način:</strong> {(online ? "online (link za video poziv dodajete u aplikaciji, pod Termini)" : "uživo")}</p>
                </div>
                <a href='https://privatnicasovi.me/rezervacije' style='display:inline-block;background:#2563eb;color:white;text-decoration:none;padding:12px 24px;border-radius:8px;font-weight:600'>Pregledajte rezervaciju</a>
                <p style='color:#9ca3af;font-size:0.8rem;margin-top:24px'>Privatni Časovi · privatnicasovi.me</p>
            </div>");

        await SendAsync(message);
    }

    public async Task SendReservationStatusAsync(string toEmail, string teacherName, string studentName, string predmet, DateTime datum, string vrijeme, bool confirmed, bool online = false, string? linkZaCas = null)
    {
        if (ShouldSkip()) return;

        var subjectPredmet = predmet;
        teacherName = Encode(teacherName);
        predmet = Encode(predmet);
        vrijeme = Encode(vrijeme);

        var datumStr = Core.Time.LokalnoVrijeme.LokalniDatum(datum).ToString("dd.MM.yyyy");
        var statusText = confirmed ? "potvrđen" : "otkazan";
        var color = confirmed ? "#16a34a" : "#dc2626";
        var subject = confirmed
            ? $"Čas potvrđen – {subjectPredmet} – Privatni Časovi"
            : $"Čas otkazan – {subjectPredmet} – Privatni Časovi";

        var message = BuildMessage(toEmail, subject,
            $@"<div style='font-family:sans-serif;max-width:480px;margin:auto;padding:32px 24px'>
                <h2 style='color:{color};margin-bottom:8px'>Rezervacija {statusText}</h2>
                <p style='color:#374151;margin-bottom:16px'>Vaša rezervacija kod nastavnika <strong>{teacherName}</strong> je <strong style='color:{color}'>{statusText}</strong>.</p>
                <div style='background:#f9fafb;border-radius:12px;padding:18px 20px;margin-bottom:24px;border:1.5px solid #e5e7eb'>
                    <p style='margin:0 0 6px;color:#374151'><strong>Predmet:</strong> {predmet}</p>
                    <p style='margin:0 0 6px;color:#374151'><strong>Datum:</strong> {datumStr}</p>
                    <p style='margin:0;color:#374151'><strong>Vrijeme:</strong> {vrijeme}</p>
                    {OnlineDio(confirmed, online, linkZaCas)}
                </div>
                <a href='https://privatnicasovi.me/rezervacije' style='display:inline-block;background:#2563eb;color:white;text-decoration:none;padding:12px 24px;border-radius:8px;font-weight:600'>Moji termini</a>
                <p style='color:#9ca3af;font-size:0.8rem;margin-top:24px'>Privatni Časovi · privatnicasovi.me</p>
            </div>");

        await SendAsync(message);
    }

    /// <summary>Red o online času u emailu o statusu: način časa i, ako postoji, link.</summary>
    private static string OnlineDio(bool confirmed, bool online, string? linkZaCas)
    {
        if (!confirmed || !online) return "";
        if (linkZaCas is null)
            return "<p style='margin:6px 0 0;color:#374151'><strong>Način:</strong> online — nastavnik će link za video poziv dodati u aplikaciji (Termini).</p>";
        var link = Encode(linkZaCas);
        return $"<p style='margin:6px 0 0;color:#374151'><strong>Način:</strong> online — <a href='{link}' style='color:#2563eb'>link za čas</a></p>";
    }

    public async Task SendOnlineLinkAsync(string toEmail, string teacherName, string predmet, DateTime datum, string vrijeme, string linkZaCas)
    {
        if (ShouldSkip()) return;

        var subjectPredmet = predmet;
        teacherName = Encode(teacherName);
        predmet = Encode(predmet);
        vrijeme = Encode(vrijeme);
        var link = Encode(linkZaCas);
        var datumStr = Core.Time.LokalnoVrijeme.LokalniDatum(datum).ToString("dd.MM.yyyy");

        var message = BuildMessage(toEmail, $"Link za online čas – {subjectPredmet} – Privatni Časovi",
            $@"<div style='font-family:sans-serif;max-width:480px;margin:auto;padding:32px 24px'>
                <h2 style='color:#1e3a5f;margin-bottom:8px'>Link za online čas</h2>
                <p style='color:#374151;margin-bottom:16px'>Nastavnik <strong>{teacherName}</strong> je dodao/la link za vaš online čas:</p>
                <div style='background:#f0f4ff;border-radius:12px;padding:18px 20px;margin-bottom:24px'>
                    <p style='margin:0 0 6px;color:#374151'><strong>Predmet:</strong> {predmet}</p>
                    <p style='margin:0 0 6px;color:#374151'><strong>Datum:</strong> {datumStr}</p>
                    <p style='margin:0;color:#374151'><strong>Vrijeme:</strong> {vrijeme}</p>
                </div>
                <a href='{link}' style='display:inline-block;background:#2563eb;color:white;text-decoration:none;padding:12px 24px;border-radius:8px;font-weight:600'>Uđi u čas</a>
                <p style='color:#6b7280;font-size:0.85rem;margin-top:16px'>Link je i u aplikaciji, pod Termini. Ako se promijeni, tamo je uvijek važeći.</p>
                <p style='color:#9ca3af;font-size:0.8rem;margin-top:24px'>Privatni Časovi · privatnicasovi.me</p>
            </div>");

        await SendAsync(message);
    }

    public async Task SendOnlineLinkReminderAsync(string toEmail, string studentName, string predmet, DateTime datum, string vrijeme)
    {
        if (ShouldSkip()) return;

        var subjectPredmet = predmet;
        studentName = Encode(studentName);
        predmet = Encode(predmet);
        vrijeme = Encode(vrijeme);
        var datumStr = Core.Time.LokalnoVrijeme.LokalniDatum(datum).ToString("dd.MM.yyyy");

        var message = BuildMessage(toEmail, $"Dodajte link za online čas – {subjectPredmet} – Privatni Časovi",
            $@"<div style='font-family:sans-serif;max-width:480px;margin:auto;padding:32px 24px'>
                <h2 style='color:#b45309;margin-bottom:8px'>Dodajte link za online čas</h2>
                <p style='color:#374151;margin-bottom:16px'>Vaš online čas uskoro počinje, a link za video poziv još nije dodat:</p>
                <div style='background:#fffbeb;border-radius:12px;padding:18px 20px;margin-bottom:24px;border:1.5px solid #fde68a'>
                    <p style='margin:0 0 6px;color:#374151'><strong>Učenik/ca:</strong> {studentName}</p>
                    <p style='margin:0 0 6px;color:#374151'><strong>Predmet:</strong> {predmet}</p>
                    <p style='margin:0 0 6px;color:#374151'><strong>Datum:</strong> {datumStr}</p>
                    <p style='margin:0;color:#374151'><strong>Vrijeme:</strong> {vrijeme}</p>
                </div>
                <p style='color:#374151;margin-bottom:20px'>Napravite sastanak (Google Meet, Zoom, Teams…), kopirajte link i zalijepite ga u Termini, kod ovog časa. Učenik će odmah dobiti obavještenje.</p>
                <a href='https://privatnicasovi.me/rezervacije' style='display:inline-block;background:#2563eb;color:white;text-decoration:none;padding:12px 24px;border-radius:8px;font-weight:600'>Dodaj link</a>
                <p style='color:#9ca3af;font-size:0.8rem;margin-top:24px'>Privatni Časovi · privatnicasovi.me</p>
            </div>");

        await SendAsync(message);
    }

    public async Task SendReservationExpiredAsync(string toEmail, string teacherName, string predmet, DateTime datum, string vrijeme, int nastavnikId)
    {
        if (ShouldSkip()) return;

        var subjectPredmet = predmet;
        teacherName = Encode(teacherName);
        predmet = Encode(predmet);
        vrijeme = Encode(vrijeme);
        var datumStr = Core.Time.LokalnoVrijeme.LokalniDatum(datum).ToString("dd.MM.yyyy");
        var profilLink = $"https://privatnicasovi.me/nastavnik/n{nastavnikId}";

        var message = BuildMessage(toEmail, $"Zahtjev za čas je istekao – {subjectPredmet} – Privatni Časovi",
            $@"<div style='font-family:sans-serif;max-width:480px;margin:auto;padding:32px 24px'>
                <h2 style='color:#b45309;margin-bottom:8px'>Zahtjev za čas je istekao</h2>
                <p style='color:#374151;margin-bottom:16px'>Nastavnik <strong>{teacherName}</strong> nije potvrdio/la vaš zahtjev na vrijeme, pa je zahtjev istekao.</p>
                <div style='background:#f9fafb;border-radius:12px;padding:18px 20px;margin-bottom:24px;border:1.5px solid #e5e7eb'>
                    <p style='margin:0 0 6px;color:#374151'><strong>Predmet:</strong> {predmet}</p>
                    <p style='margin:0 0 6px;color:#374151'><strong>Datum:</strong> {datumStr}</p>
                    <p style='margin:0;color:#374151'><strong>Vrijeme:</strong> {vrijeme}</p>
                </div>
                <a href='{profilLink}' style='display:inline-block;background:#2563eb;color:white;text-decoration:none;padding:12px 24px;border-radius:8px;font-weight:600'>Zatražite novi termin</a>
                <p style='color:#9ca3af;font-size:0.8rem;margin-top:24px'>Privatni Časovi · privatnicasovi.me</p>
            </div>");

        await SendAsync(message);
    }

    public async Task SendReservationCancelledByStudentAsync(string toEmail, string studentName, string predmet, DateTime datum, string vrijeme)
    {
        if (ShouldSkip()) return;

        var subjectStudent = studentName;
        studentName = Encode(studentName);
        predmet = Encode(predmet);
        vrijeme = Encode(vrijeme);
        var datumStr = Core.Time.LokalnoVrijeme.LokalniDatum(datum).ToString("dd.MM.yyyy");

        var message = BuildMessage(toEmail, $"Čas je otkazan – {subjectStudent} – Privatni Časovi",
            $@"<div style='font-family:sans-serif;max-width:480px;margin:auto;padding:32px 24px'>
                <h2 style='color:#b91c1c;margin-bottom:8px'>Učenik je otkazao čas</h2>
                <p style='color:#374151;margin-bottom:16px'>Učenik/ca <strong>{studentName}</strong> je otkazao/la čas:</p>
                <div style='background:#f9fafb;border-radius:12px;padding:18px 20px;margin-bottom:24px;border:1.5px solid #e5e7eb'>
                    <p style='margin:0 0 6px;color:#374151'><strong>Predmet:</strong> {predmet}</p>
                    <p style='margin:0 0 6px;color:#374151'><strong>Datum:</strong> {datumStr}</p>
                    <p style='margin:0;color:#374151'><strong>Vrijeme:</strong> {vrijeme}</p>
                </div>
                <a href='https://privatnicasovi.me/rezervacije' style='display:inline-block;background:#2563eb;color:white;text-decoration:none;padding:12px 24px;border-radius:8px;font-weight:600'>Pregledajte rezervacije</a>
                <p style='color:#9ca3af;font-size:0.8rem;margin-top:24px'>Privatni Časovi · privatnicasovi.me</p>
            </div>");

        await SendAsync(message);
    }

    private static string Encode(string? value) => System.Net.WebUtility.HtmlEncode(value ?? string.Empty);

    private bool ShouldSkip() =>
        _env.IsDevelopment() && (string.IsNullOrWhiteSpace(_settings.Username) || _settings.Username.Contains("your-email"));

    public async Task SendPasswordResetAsync(string toEmail, string resetLink)
    {
        if (_env.IsDevelopment() && (string.IsNullOrWhiteSpace(_settings.Username) || _settings.Username.Contains("your-email")))
        {
            _logger.LogWarning("SMTP nije podešen. Password reset link za {Email}: {Link}", toEmail, resetLink);
            return;
        }

        resetLink = Encode(resetLink);
        var message = BuildMessage(toEmail, "Reset lozinke – Privatni Časovi",
            $@"<div style='font-family:sans-serif;max-width:480px;margin:auto;padding:32px 24px'>
                    <h2 style='color:#1e3a5f;margin-bottom:8px'>Reset lozinke</h2>
                    <p style='color:#374151;margin-bottom:24px'>Primili smo zahtjev za reset lozinke za vaš nalog na platformi <strong>Privatni Časovi</strong>. Kliknite na dugme ispod da postavite novu lozinku:</p>
                    <a href='{resetLink}' style='display:inline-block;background:#2563eb;color:white;text-decoration:none;padding:14px 28px;border-radius:8px;font-weight:600;font-size:1rem'>Postavite novu lozinku</a>
                    <p style='color:#6b7280;font-size:0.85rem;margin-top:24px'>Link važi <strong>30 minuta</strong>. Ako niste tražili reset lozinke, zanemarite ovu poruku &mdash; vaša lozinka ostaje ista.</p>
                    <p style='color:#9ca3af;font-size:0.8rem;margin-top:12px'>Privatni Časovi &middot; privatnicasovi.me</p>
                </div>");

        await SendAsync(message);
    }

    private MimeMessage BuildMessage(string toEmail, string subject, string htmlBody)
    {
        var msg = new MimeMessage();
        msg.From.Add(new MailboxAddress(_settings.FromName, _settings.FromEmail));
        msg.To.Add(MailboxAddress.Parse(toEmail));
        msg.Subject = subject;
        msg.Body = new TextPart("html") { Text = htmlBody };
        return msg;
    }

    // Poslije ovoliko neuspjeha zaredom (npr. Gmail javi da je dnevni limit potrošen) slanje se prekida
    private const int MaxUzastopnihGresaka = 5;

    public async Task<int> SendObavjestenjeAsync(IReadOnlyList<(string Email, string OdjavaLink)> primaoci,
        string naslov, string sadrzaj, string? link, string? linkTekst, TimeSpan pauza, Func<int, Task>? napredak = null)
    {
        if (ShouldSkip()) return primaoci.Count;

        var subject = naslov;
        naslov = Encode(naslov);
        // Novi redovi iz forme postaju <br>, ostalo se enkodira
        sadrzaj = Encode(sadrzaj).Replace("\r\n", "\n").Replace("\n", "<br>");
        var dugme = string.IsNullOrWhiteSpace(link)
            ? ""
            : $@"<a href='{Encode(link)}' style='display:inline-block;background:#2563eb;color:white;text-decoration:none;padding:12px 24px;border-radius:8px;font-weight:600'>{Encode(string.IsNullOrWhiteSpace(linkTekst) ? "Saznajte više" : linkTekst)}</a>";

        var html = $@"<div style='font-family:sans-serif;max-width:480px;margin:auto;padding:32px 24px'>
                <h2 style='color:#1e3a5f;margin-bottom:12px'>{naslov}</h2>
                <p style='color:#374151;line-height:1.6;margin-bottom:24px'>{sadrzaj}</p>
                {dugme}
                <p style='color:#9ca3af;font-size:0.8rem;margin-top:24px'>Ovaj email ste dobili jer imate nalog na platformi Privatni Časovi.
                    <a href='{{ODJAVA}}' style='color:#9ca3af'>Odjavite se od emailova sa novostima</a>
                    (emailovi o rezervacijama i terminima i dalje stižu).</p>
            </div>";

        // Jedna konekcija za cijelo slanje: stotine zasebnih prijava zaredom Gmail tretira kao napad
        var poslato = 0;
        var greskeZaredom = 0;
        using var client = new SmtpClient();
        foreach (var (toEmail, odjavaLink) in primaoci)
        {
            try
            {
                if (!client.IsConnected)
                {
                    await client.ConnectAsync(_settings.Host, _settings.Port, SecureSocketOptions.StartTls);
                    await client.AuthenticateAsync(_settings.Username, _settings.Password);
                }
                var poruka = BuildMessage(toEmail, $"{subject} – Privatni Časovi",
                    html.Replace("{{ODJAVA}}", Encode(odjavaLink)));
                // Gmail/Outlook tada prikazuju svoje dugme "Otkaži pretplatu" (jedan klik, RFC 8058)
                poruka.Headers.Add("List-Unsubscribe", $"<{odjavaLink}>");
                poruka.Headers.Add("List-Unsubscribe-Post", "List-Unsubscribe=One-Click");
                await client.SendAsync(poruka);
                poslato++;
                greskeZaredom = 0;
            }
            catch (Exception ex)
            {
                _logger.LogWarning(ex, "Email obavještenja na {Email} nije poslat", toEmail);
                if (++greskeZaredom >= MaxUzastopnihGresaka)
                {
                    _logger.LogError("Slanje obavještenja prekinuto nakon {Broj} neuspjeha zaredom", greskeZaredom);
                    break;
                }
                // Konekcija je možda pala: sljedeći email otvara novu
                if (client.IsConnected)
                {
                    try { await client.DisconnectAsync(true); } catch { /* već prekinuta */ }
                }
            }
            // Javljanje napretka je van try-bloka: njegova greška (npr. obavještenje obrisano usred
            // slanja) ne smije se brojati kao neuspjeli email niti prekidati SMTP konekciju
            if (napredak != null && poslato > 0 && poslato % 20 == 0 && greskeZaredom == 0)
            {
                try { await napredak(poslato); }
                catch (Exception ex) { _logger.LogWarning(ex, "Napredak slanja obavještenja nije sačuvan"); }
            }
            await Task.Delay(pauza);
        }
        if (client.IsConnected) await client.DisconnectAsync(true);
        return poslato;
    }

    private async Task SendAsync(MimeMessage message)
    {
        using var client = new SmtpClient();
        await client.ConnectAsync(_settings.Host, _settings.Port, SecureSocketOptions.StartTls);
        await client.AuthenticateAsync(_settings.Username, _settings.Password);
        await client.SendAsync(message);
        await client.DisconnectAsync(true);
    }
}
