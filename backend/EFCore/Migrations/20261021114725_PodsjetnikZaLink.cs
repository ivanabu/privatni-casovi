using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace EFCore.Migrations
{
    /// <inheritdoc />
    public partial class PodsjetnikZaLink : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<bool>(
                name: "PodsjetnikZaLinkPoslat",
                table: "Rezervacije",
                type: "bit",
                nullable: false,
                defaultValue: false);

            // Prije izbora "Uživo / Online" časovi kod nastavnika koji drže samo online
            // su upisivani kao Online = 0; označavamo ih kao online da ne piše "Uživo"
            migrationBuilder.Sql(
                @"UPDATE r SET r.Online = 1
                  FROM Rezervacije r
                  INNER JOIN Nastavnici n ON n.Id = r.NastavnikId
                  WHERE n.Online = 1 AND n.Lokacija = 0 AND r.Online = 0;");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "PodsjetnikZaLinkPoslat",
                table: "Rezervacije");
        }
    }
}
