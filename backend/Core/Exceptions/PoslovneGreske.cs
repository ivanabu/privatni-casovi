namespace Core.Exceptions;

// Greške poslovnih pravila. Njihova poruka je namijenjena korisniku i smije se vratiti klijentu.
// Ostali izuzeci (npr. InvalidOperationException iz EF-a ili .NET-a) mogu nositi interne detalje,
// pa se klijentu nikad ne vraća njihova poruka.

/// <summary>Neispravan zahtjev (HTTP 400), npr. nevažeće vrijeme ili cijena.</summary>
public class NevazeciZahtjevException : Exception
{
    public NevazeciZahtjevException(string message) : base(message) { }
}

/// <summary>Zahtjev je ispravan, ali je u sukobu sa trenutnim stanjem (HTTP 409), npr. termin je zauzet.</summary>
public class KonfliktException : Exception
{
    public KonfliktException(string message, Exception? innerException = null) : base(message, innerException) { }
}
