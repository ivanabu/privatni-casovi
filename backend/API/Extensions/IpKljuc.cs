using System.Net.Sockets;

namespace API.Extensions;

/// <summary>
/// Ključ za limite po IP adresi. Za IPv6 se uzima cijela /64 mreža: jedan korisnik obično dobija
/// milijarde adresa iz iste mreže, pa bi inače svaki zahtjev mogao doći sa "nove" adrese.
/// Koriste ga i rate limiter (Program.cs) i zaključavanje prijave (AuthController).
/// </summary>
public static class IpKljuc
{
    public static string Za(HttpContext ctx)
    {
        var ip = ctx.Connection.RemoteIpAddress;
        if (ip is null) return "unknown";
        if (ip.IsIPv4MappedToIPv6) ip = ip.MapToIPv4();
        if (ip.AddressFamily == AddressFamily.InterNetworkV6)
            return "v6:" + Convert.ToHexString(ip.GetAddressBytes(), 0, 8);
        return ip.ToString();
    }
}
