using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace EFCore.Migrations
{
    /// <inheritdoc />
    public partial class ModelCleanupAndAuthCodes : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_Recenzije_Ucenici_UcenikId",
                table: "Recenzije");

            // --- Ručno dodato: prebacivanje podataka (EF ovo ne generiše sam) ---

            // 1) Recenzije.UcenikId je do sada bio Ucenici.Id; od sada je Users.Id (kao u Rezervacijama)
            migrationBuilder.Sql(@"
UPDATE r SET r.UcenikId = u.UserId
FROM Recenzije r
INNER JOIN Ucenici u ON u.Id = r.UcenikId;");

            // 2) Ako je isti korisnik ostavio više recenzija istom nastavniku, zadržava se najnovija
            //    (inače unique indeks IX_Recenzije_UcenikId_NastavnikId ne bi mogao da se napravi).
            //    Nastavnicima kojima je nešto obrisano preračunava se keširana ocjena.
            migrationBuilder.Sql(@"
DECLARE @affected TABLE (NastavnikId int);

WITH d AS (
    SELECT Id, NastavnikId,
           ROW_NUMBER() OVER (PARTITION BY UcenikId, NastavnikId ORDER BY Datum DESC, Id DESC) AS rn
    FROM Recenzije
)
DELETE FROM d
OUTPUT deleted.NastavnikId INTO @affected
WHERE rn > 1;

UPDATE n SET
    BrojRecenzija = (SELECT COUNT(*) FROM Recenzije r WHERE r.NastavnikId = n.Id),
    Ocjena = ISNULL((SELECT ROUND(AVG(CAST(r.Ocjena AS decimal(9,4))), 1)
                     FROM Recenzije r WHERE r.NastavnikId = n.Id), 0)
FROM Nastavnici n
WHERE n.Id IN (SELECT DISTINCT NastavnikId FROM @affected);");

            // --- Kraj ručno dodatog dijela ---

            migrationBuilder.DropIndex(
                name: "IX_Recenzije_UcenikId",
                table: "Recenzije");

            migrationBuilder.DropColumn(
                name: "FirebaseUid",
                table: "Users");

            migrationBuilder.AlterColumn<string>(
                name: "Email",
                table: "Users",
                type: "nvarchar(256)",
                maxLength: 256,
                nullable: false,
                oldClrType: typeof(string),
                oldType: "nvarchar(max)");

            migrationBuilder.CreateTable(
                name: "AuthCodes",
                columns: table => new
                {
                    Id = table.Column<int>(type: "int", nullable: false)
                        .Annotation("SqlServer:Identity", "1, 1"),
                    Purpose = table.Column<string>(type: "nvarchar(32)", maxLength: 32, nullable: false),
                    Email = table.Column<string>(type: "nvarchar(256)", maxLength: 256, nullable: false),
                    CodeHash = table.Column<string>(type: "nvarchar(128)", maxLength: 128, nullable: false),
                    Attempts = table.Column<int>(type: "int", nullable: false),
                    ExpiresAt = table.Column<DateTime>(type: "datetime2", nullable: false),
                    CreatedAt = table.Column<DateTime>(type: "datetime2", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_AuthCodes", x => x.Id);
                });

            migrationBuilder.CreateIndex(
                name: "IX_Users_Email",
                table: "Users",
                column: "Email",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_Recenzije_UcenikId_NastavnikId",
                table: "Recenzije",
                columns: new[] { "UcenikId", "NastavnikId" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_AuthCodes_ExpiresAt",
                table: "AuthCodes",
                column: "ExpiresAt");

            migrationBuilder.CreateIndex(
                name: "IX_AuthCodes_Purpose_Email",
                table: "AuthCodes",
                columns: new[] { "Purpose", "Email" },
                unique: true);

            migrationBuilder.AddForeignKey(
                name: "FK_Recenzije_Users_UcenikId",
                table: "Recenzije",
                column: "UcenikId",
                principalTable: "Users",
                principalColumn: "Id",
                onDelete: ReferentialAction.Restrict);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_Recenzije_Users_UcenikId",
                table: "Recenzije");

            // --- Ručno dodato: vraćanje Recenzije.UcenikId sa Users.Id na Ucenici.Id ---
            // Korisnicima koji su ostavili recenziju a nemaju Ucenik profil, profil se prvo napravi
            migrationBuilder.Sql(@"
INSERT INTO Ucenici (UserId)
SELECT DISTINCT r.UcenikId
FROM Recenzije r
WHERE NOT EXISTS (SELECT 1 FROM Ucenici u WHERE u.UserId = r.UcenikId);

UPDATE r SET r.UcenikId = u.Id
FROM Recenzije r
INNER JOIN Ucenici u ON u.UserId = r.UcenikId;");
            // --- Kraj ručno dodatog dijela ---

            migrationBuilder.DropTable(
                name: "AuthCodes");

            migrationBuilder.DropIndex(
                name: "IX_Users_Email",
                table: "Users");

            migrationBuilder.DropIndex(
                name: "IX_Recenzije_UcenikId_NastavnikId",
                table: "Recenzije");

            migrationBuilder.AlterColumn<string>(
                name: "Email",
                table: "Users",
                type: "nvarchar(max)",
                nullable: false,
                oldClrType: typeof(string),
                oldType: "nvarchar(256)",
                oldMaxLength: 256);

            migrationBuilder.AddColumn<string>(
                name: "FirebaseUid",
                table: "Users",
                type: "nvarchar(max)",
                nullable: true);

            migrationBuilder.CreateIndex(
                name: "IX_Recenzije_UcenikId",
                table: "Recenzije",
                column: "UcenikId");

            migrationBuilder.AddForeignKey(
                name: "FK_Recenzije_Ucenici_UcenikId",
                table: "Recenzije",
                column: "UcenikId",
                principalTable: "Ucenici",
                principalColumn: "Id",
                onDelete: ReferentialAction.Restrict);
        }
    }
}
