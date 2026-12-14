namespace API.Services;

/// <summary>
/// Dozvoljene adrese za Web Push pretplate: samo push servisi browsera, preko HTTPS-a.
/// Server na ove adrese šalje zahtjeve, pa proizvoljna adresa (npr. interni servis) ne smije proći.
/// </summary>
public static class PushEndpointValidator
{
    private const int MaxEndpointLength = 1000;

    private static readonly string[] DozvoljeniDomeni =
    {
        "fcm.googleapis.com",          // Chrome, Edge (novi), Opera, Samsung Internet, Android
        "android.googleapis.com",      // starije Chrome pretplate (GCM)
        "push.services.mozilla.com",   // Firefox
        "notify.windows.com",          // Edge / Windows (WNS)
        "push.apple.com"               // Safari (macOS, iOS 16.4+)
    };

    public static bool IsAllowed(string? endpoint)
    {
        if (string.IsNullOrWhiteSpace(endpoint) || endpoint.Length > MaxEndpointLength) return false;
        if (!Uri.TryCreate(endpoint, UriKind.Absolute, out var uri)) return false;
        if (uri.Scheme != Uri.UriSchemeHttps || !uri.IsDefaultPort) return false;

        var host = uri.Host.ToLowerInvariant();
        return DozvoljeniDomeni.Any(d => host == d || host.EndsWith("." + d, StringComparison.Ordinal));
    }
}
