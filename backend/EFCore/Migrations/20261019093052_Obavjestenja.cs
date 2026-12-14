using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace EFCore.Migrations
{
    /// <inheritdoc />
    public partial class Obavjestenja : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<DateTime>(
                name: "ObavjestenjaProcitanaDo",
                table: "Users",
                type: "datetime2",
                nullable: true);

            migrationBuilder.CreateTable(
                name: "Obavjestenja",
                columns: table => new
                {
                    Id = table.Column<int>(type: "int", nullable: false)
                        .Annotation("SqlServer:Identity", "1, 1"),
                    Naslov = table.Column<string>(type: "nvarchar(120)", maxLength: 120, nullable: false),
                    Sadrzaj = table.Column<string>(type: "nvarchar(2000)", maxLength: 2000, nullable: false),
                    Link = table.Column<string>(type: "nvarchar(500)", maxLength: 500, nullable: true),
                    LinkTekst = table.Column<string>(type: "nvarchar(60)", maxLength: 60, nullable: true),
                    Publika = table.Column<string>(type: "nvarchar(20)", maxLength: 20, nullable: false),
                    Datum = table.Column<DateTime>(type: "datetime2", nullable: false),
                    PoslaoId = table.Column<int>(type: "int", nullable: false),
                    PrimalacId = table.Column<int>(type: "int", nullable: true),
                    SaljePush = table.Column<bool>(type: "bit", nullable: false),
                    SaljeEmail = table.Column<bool>(type: "bit", nullable: false),
                    BrojPrimalaca = table.Column<int>(type: "int", nullable: false),
                    PushPoslato = table.Column<int>(type: "int", nullable: false),
                    EmailPoslato = table.Column<int>(type: "int", nullable: false),
                    SlanjeZavrseno = table.Column<bool>(type: "bit", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_Obavjestenja", x => x.Id);
                    table.ForeignKey(
                        name: "FK_Obavjestenja_Users_PrimalacId",
                        column: x => x.PrimalacId,
                        principalTable: "Users",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateIndex(
                name: "IX_Obavjestenja_Datum",
                table: "Obavjestenja",
                column: "Datum");

            migrationBuilder.CreateIndex(
                name: "IX_Obavjestenja_PrimalacId_Datum",
                table: "Obavjestenja",
                columns: new[] { "PrimalacId", "Datum" });
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "Obavjestenja");

            migrationBuilder.DropColumn(
                name: "ObavjestenjaProcitanaDo",
                table: "Users");
        }
    }
}
