using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace EFCore.Migrations
{
    /// <summary>
    /// U bazi je svaki predmet iz početnog seed-a postojao dvaput (Id 1–16 i 17–32, isti redoslijed kao
    /// SeedData), a nastavnici su bili vezani za obje kopije: pri čuvanju profila backend je predmet tražio
    /// po nazivu i vezivao nastavnika za SVAKI red sa tim nazivom.
    ///
    /// Ova migracija za svaki naziv zadržava najstariju kopiju (najmanji Id), sve veze prebacuje na nju,
    /// briše duple veze i višak redova, i dodaje unique indeks na Predmeti.Naziv da se ovo ne ponovi.
    /// Isto čišćenje radi i za nivoe obrazovanja (tamo bez unique indeksa, jer je kolona nvarchar(max)).
    /// SQL je idempotentan: na bazi bez duplikata ne mijenja ništa.
    /// </summary>
    public partial class UklanjanjeDuplihPredmeta : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "IX_Predmeti_Naziv",
                table: "Predmeti");

            // --- Ručno dodato: čišćenje duplikata (mora prije unique indeksa) ---
            migrationBuilder.Sql(@"
SET NOCOUNT ON;

/* ===== Predmeti ===== */
DECLARE @predmeti TABLE (Id int PRIMARY KEY, ZadrzaniId int NOT NULL);

-- Svaki predmet -> najstarija kopija istog naziva (poređenje po kolaciji baze: bez obzira na
-- velika/mala slova i razmake na krajevima, isto kao što će ga porediti unique indeks)
INSERT INTO @predmeti (Id, ZadrzaniId)
SELECT Id, MIN(Id) OVER (PARTITION BY LTRIM(RTRIM(Naziv)))
FROM Predmeti;

-- Svakom nastavniku ostaje tačno jedna veza po predmetu (prednost ima veza na zadržanu kopiju)
DELETE np
FROM NastavnikPredmet np
INNER JOIN (
    SELECT x.NastavnikId, x.PredmetId,
           ROW_NUMBER() OVER (
               PARTITION BY x.NastavnikId, m.ZadrzaniId
               ORDER BY CASE WHEN x.PredmetId = m.ZadrzaniId THEN 0 ELSE 1 END, x.PredmetId) AS rn
    FROM NastavnikPredmet x
    INNER JOIN @predmeti m ON m.Id = x.PredmetId
) d ON d.NastavnikId = np.NastavnikId AND d.PredmetId = np.PredmetId
WHERE d.rn > 1;

-- Preostale veze na kopije prebacujemo na zadržani predmet
UPDATE np SET np.PredmetId = m.ZadrzaniId
FROM NastavnikPredmet np
INNER JOIN @predmeti m ON m.Id = np.PredmetId
WHERE m.Id <> m.ZadrzaniId;

-- Kopije više niko ne koristi
DELETE p
FROM Predmeti p
INNER JOIN @predmeti m ON m.Id = p.Id
WHERE m.Id <> m.ZadrzaniId;

-- Razmaci na početku/kraju naziva
UPDATE Predmeti SET Naziv = LTRIM(RTRIM(Naziv))
WHERE DATALENGTH(Naziv) <> DATALENGTH(LTRIM(RTRIM(Naziv)));

/* ===== Nivoi obrazovanja (isti seed, isti problem) ===== */
DECLARE @nivoi TABLE (Id int PRIMARY KEY, ZadrzaniId int NOT NULL);

INSERT INTO @nivoi (Id, ZadrzaniId)
SELECT Id, MIN(Id) OVER (PARTITION BY CAST(LTRIM(RTRIM(Naziv)) AS nvarchar(450)))
FROM NivoiObrazovanja;

-- Jedna veza po nastavniku i nivou; prednost ima veza sa unesenom cijenom, pa veza na zadržanu kopiju
DELETE nn
FROM NastavnikNivo nn
INNER JOIN (
    SELECT x.NastavnikId, x.NivoObrazovanjaId,
           ROW_NUMBER() OVER (
               PARTITION BY x.NastavnikId, m.ZadrzaniId
               ORDER BY CASE WHEN x.Cijena IS NOT NULL THEN 0 ELSE 1 END,
                        CASE WHEN x.NivoObrazovanjaId = m.ZadrzaniId THEN 0 ELSE 1 END,
                        x.NivoObrazovanjaId) AS rn
    FROM NastavnikNivo x
    INNER JOIN @nivoi m ON m.Id = x.NivoObrazovanjaId
) d ON d.NastavnikId = nn.NastavnikId AND d.NivoObrazovanjaId = nn.NivoObrazovanjaId
WHERE d.rn > 1;

UPDATE nn SET nn.NivoObrazovanjaId = m.ZadrzaniId
FROM NastavnikNivo nn
INNER JOIN @nivoi m ON m.Id = nn.NivoObrazovanjaId
WHERE m.Id <> m.ZadrzaniId;

DELETE n
FROM NivoiObrazovanja n
INNER JOIN @nivoi m ON m.Id = n.Id
WHERE m.Id <> m.ZadrzaniId;
");

            migrationBuilder.CreateIndex(
                name: "IX_Predmeti_Naziv",
                table: "Predmeti",
                column: "Naziv",
                unique: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            // Vraća se samo indeks (bez unique); obrisani duplikati se ne vraćaju — za to postoji backup
            migrationBuilder.DropIndex(
                name: "IX_Predmeti_Naziv",
                table: "Predmeti");

            migrationBuilder.CreateIndex(
                name: "IX_Predmeti_Naziv",
                table: "Predmeti",
                column: "Naziv");
        }
    }
}
