using System.Globalization;
using System.Text.Json;
using System.Text.Json.Serialization;

namespace API.Extensions;

/// <summary>
/// Sva vremena u bazi su UTC, ali SQL Server ne čuva "vrstu" vremena, pa ih EF vraća kao
/// DateTimeKind.Unspecified i JSON ih piše bez "Z" (npr. "2026-10-13T14:00:00").
/// Browser takav tekst čita kao lokalno vrijeme, pa su vremena poruka i recenzija bila pomjerena 1–2 sata.
/// Ovaj konverter ih uvijek piše kao UTC sa "Z", a pri čitanju ih pretvara u UTC.
/// </summary>
public sealed class UtcDateTimeConverter : JsonConverter<DateTime>
{
    public override DateTime Read(ref Utf8JsonReader reader, Type typeToConvert, JsonSerializerOptions options)
    {
        var value = reader.GetDateTime();
        return value.Kind switch
        {
            DateTimeKind.Local => value.ToUniversalTime(),
            DateTimeKind.Unspecified => DateTime.SpecifyKind(value, DateTimeKind.Utc),
            _ => value
        };
    }

    public override void Write(Utf8JsonWriter writer, DateTime value, JsonSerializerOptions options)
    {
        var utc = value.Kind switch
        {
            DateTimeKind.Local => value.ToUniversalTime(),
            DateTimeKind.Unspecified => DateTime.SpecifyKind(value, DateTimeKind.Utc),
            _ => value
        };
        // Milisekunde (kao JavaScript Date) — svi browseri ovaj format čitaju pouzdano
        writer.WriteStringValue(utc.ToString("yyyy-MM-dd'T'HH:mm:ss.fff'Z'", CultureInfo.InvariantCulture));
    }
}
