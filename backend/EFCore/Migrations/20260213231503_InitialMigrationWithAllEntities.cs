using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

#pragma warning disable CA1814 // Prefer jagged arrays over multidimensional

namespace EFCore.Migrations
{
    /// <inheritdoc />
    public partial class InitialMigrationWithAllEntities : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_Users_Roles_RoleId",
                table: "Users");

            migrationBuilder.DropTable(
                name: "Roles");

            migrationBuilder.DropIndex(
                name: "IX_Users_RoleId",
                table: "Users");

            migrationBuilder.DropColumn(
                name: "RoleId",
                table: "Users");

            migrationBuilder.RenameColumn(
                name: "Surname",
                table: "Users",
                newName: "Uloga");

            migrationBuilder.RenameColumn(
                name: "Name",
                table: "Users",
                newName: "Prezime");

            migrationBuilder.RenameColumn(
                name: "City",
                table: "Users",
                newName: "Ime");

            migrationBuilder.AddColumn<string>(
                name: "Avatar",
                table: "Users",
                type: "nvarchar(max)",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "Grad",
                table: "Users",
                type: "nvarchar(max)",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "Telefon",
                table: "Users",
                type: "nvarchar(max)",
                nullable: true);

            migrationBuilder.CreateTable(
                name: "Nastavnici",
                columns: table => new
                {
                    Id = table.Column<int>(type: "int", nullable: false)
                        .Annotation("SqlServer:Identity", "1, 1"),
                    UserId = table.Column<int>(type: "int", nullable: false),
                    Opis = table.Column<string>(type: "nvarchar(max)", nullable: false),
                    CijenaPoSatu = table.Column<decimal>(type: "decimal(18,2)", nullable: false),
                    Iskustvo = table.Column<int>(type: "int", nullable: false),
                    Ocjena = table.Column<decimal>(type: "decimal(3,1)", nullable: false),
                    BrojRecenzija = table.Column<int>(type: "int", nullable: false),
                    Online = table.Column<bool>(type: "bit", nullable: false),
                    Lokacija = table.Column<bool>(type: "bit", nullable: false),
                    Verifikovan = table.Column<bool>(type: "bit", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_Nastavnici", x => x.Id);
                    table.ForeignKey(
                        name: "FK_Nastavnici_Users_UserId",
                        column: x => x.UserId,
                        principalTable: "Users",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "NivoiObrazovanja",
                columns: table => new
                {
                    Id = table.Column<int>(type: "int", nullable: false)
                        .Annotation("SqlServer:Identity", "1, 1"),
                    Naziv = table.Column<string>(type: "nvarchar(max)", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_NivoiObrazovanja", x => x.Id);
                });

            migrationBuilder.CreateTable(
                name: "Poruke",
                columns: table => new
                {
                    Id = table.Column<int>(type: "int", nullable: false)
                        .Annotation("SqlServer:Identity", "1, 1"),
                    PosiljalacId = table.Column<int>(type: "int", nullable: false),
                    PrimalacId = table.Column<int>(type: "int", nullable: false),
                    Tekst = table.Column<string>(type: "nvarchar(max)", nullable: false),
                    Datum = table.Column<DateTime>(type: "datetime2", nullable: false),
                    Procitana = table.Column<bool>(type: "bit", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_Poruke", x => x.Id);
                    table.ForeignKey(
                        name: "FK_Poruke_Users_PosiljalacId",
                        column: x => x.PosiljalacId,
                        principalTable: "Users",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_Poruke_Users_PrimalacId",
                        column: x => x.PrimalacId,
                        principalTable: "Users",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateTable(
                name: "Predmeti",
                columns: table => new
                {
                    Id = table.Column<int>(type: "int", nullable: false)
                        .Annotation("SqlServer:Identity", "1, 1"),
                    Naziv = table.Column<string>(type: "nvarchar(max)", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_Predmeti", x => x.Id);
                });

            migrationBuilder.CreateTable(
                name: "Ucenici",
                columns: table => new
                {
                    Id = table.Column<int>(type: "int", nullable: false)
                        .Annotation("SqlServer:Identity", "1, 1"),
                    UserId = table.Column<int>(type: "int", nullable: false),
                    NivoObrazovanja = table.Column<string>(type: "nvarchar(max)", nullable: true),
                    Interesovanja = table.Column<string>(type: "nvarchar(max)", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_Ucenici", x => x.Id);
                    table.ForeignKey(
                        name: "FK_Ucenici_Users_UserId",
                        column: x => x.UserId,
                        principalTable: "Users",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "Dostupnosti",
                columns: table => new
                {
                    Id = table.Column<int>(type: "int", nullable: false)
                        .Annotation("SqlServer:Identity", "1, 1"),
                    NastavnikId = table.Column<int>(type: "int", nullable: false),
                    Dan = table.Column<string>(type: "nvarchar(max)", nullable: false),
                    Od = table.Column<string>(type: "nvarchar(max)", nullable: false),
                    Do = table.Column<string>(type: "nvarchar(max)", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_Dostupnosti", x => x.Id);
                    table.ForeignKey(
                        name: "FK_Dostupnosti_Nastavnici_NastavnikId",
                        column: x => x.NastavnikId,
                        principalTable: "Nastavnici",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "Rezervacije",
                columns: table => new
                {
                    Id = table.Column<int>(type: "int", nullable: false)
                        .Annotation("SqlServer:Identity", "1, 1"),
                    NastavnikId = table.Column<int>(type: "int", nullable: false),
                    UcenikId = table.Column<int>(type: "int", nullable: false),
                    Predmet = table.Column<string>(type: "nvarchar(max)", nullable: false),
                    Datum = table.Column<DateTime>(type: "datetime2", nullable: false),
                    Vrijeme = table.Column<string>(type: "nvarchar(max)", nullable: false),
                    Trajanje = table.Column<int>(type: "int", nullable: false),
                    Status = table.Column<string>(type: "nvarchar(max)", nullable: false),
                    Cijena = table.Column<decimal>(type: "decimal(18,2)", nullable: false),
                    Napomena = table.Column<string>(type: "nvarchar(max)", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_Rezervacije", x => x.Id);
                    table.ForeignKey(
                        name: "FK_Rezervacije_Nastavnici_NastavnikId",
                        column: x => x.NastavnikId,
                        principalTable: "Nastavnici",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_Rezervacije_Users_UcenikId",
                        column: x => x.UcenikId,
                        principalTable: "Users",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateTable(
                name: "NastavnikNivo",
                columns: table => new
                {
                    NastavnikId = table.Column<int>(type: "int", nullable: false),
                    NivoObrazovanjaId = table.Column<int>(type: "int", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_NastavnikNivo", x => new { x.NastavnikId, x.NivoObrazovanjaId });
                    table.ForeignKey(
                        name: "FK_NastavnikNivo_Nastavnici_NastavnikId",
                        column: x => x.NastavnikId,
                        principalTable: "Nastavnici",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "FK_NastavnikNivo_NivoiObrazovanja_NivoObrazovanjaId",
                        column: x => x.NivoObrazovanjaId,
                        principalTable: "NivoiObrazovanja",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "NastavnikPredmet",
                columns: table => new
                {
                    NastavnikId = table.Column<int>(type: "int", nullable: false),
                    PredmetId = table.Column<int>(type: "int", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_NastavnikPredmet", x => new { x.NastavnikId, x.PredmetId });
                    table.ForeignKey(
                        name: "FK_NastavnikPredmet_Nastavnici_NastavnikId",
                        column: x => x.NastavnikId,
                        principalTable: "Nastavnici",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "FK_NastavnikPredmet_Predmeti_PredmetId",
                        column: x => x.PredmetId,
                        principalTable: "Predmeti",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "Recenzije",
                columns: table => new
                {
                    Id = table.Column<int>(type: "int", nullable: false)
                        .Annotation("SqlServer:Identity", "1, 1"),
                    UcenikId = table.Column<int>(type: "int", nullable: false),
                    NastavnikId = table.Column<int>(type: "int", nullable: false),
                    Ocjena = table.Column<int>(type: "int", nullable: false),
                    Komentar = table.Column<string>(type: "nvarchar(max)", nullable: false),
                    Datum = table.Column<DateTime>(type: "datetime2", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_Recenzije", x => x.Id);
                    table.ForeignKey(
                        name: "FK_Recenzije_Nastavnici_NastavnikId",
                        column: x => x.NastavnikId,
                        principalTable: "Nastavnici",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "FK_Recenzije_Ucenici_UcenikId",
                        column: x => x.UcenikId,
                        principalTable: "Ucenici",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateIndex(
                name: "IX_Dostupnosti_NastavnikId",
                table: "Dostupnosti",
                column: "NastavnikId");

            migrationBuilder.CreateIndex(
                name: "IX_Nastavnici_UserId",
                table: "Nastavnici",
                column: "UserId",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_NastavnikNivo_NivoObrazovanjaId",
                table: "NastavnikNivo",
                column: "NivoObrazovanjaId");

            migrationBuilder.CreateIndex(
                name: "IX_NastavnikPredmet_PredmetId",
                table: "NastavnikPredmet",
                column: "PredmetId");

            migrationBuilder.CreateIndex(
                name: "IX_Poruke_PosiljalacId",
                table: "Poruke",
                column: "PosiljalacId");

            migrationBuilder.CreateIndex(
                name: "IX_Poruke_PrimalacId",
                table: "Poruke",
                column: "PrimalacId");

            migrationBuilder.CreateIndex(
                name: "IX_Recenzije_NastavnikId",
                table: "Recenzije",
                column: "NastavnikId");

            migrationBuilder.CreateIndex(
                name: "IX_Recenzije_UcenikId",
                table: "Recenzije",
                column: "UcenikId");

            migrationBuilder.CreateIndex(
                name: "IX_Rezervacije_NastavnikId",
                table: "Rezervacije",
                column: "NastavnikId");

            migrationBuilder.CreateIndex(
                name: "IX_Rezervacije_UcenikId",
                table: "Rezervacije",
                column: "UcenikId");

            migrationBuilder.CreateIndex(
                name: "IX_Ucenici_UserId",
                table: "Ucenici",
                column: "UserId",
                unique: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "Dostupnosti");

            migrationBuilder.DropTable(
                name: "NastavnikNivo");

            migrationBuilder.DropTable(
                name: "NastavnikPredmet");

            migrationBuilder.DropTable(
                name: "Poruke");

            migrationBuilder.DropTable(
                name: "Recenzije");

            migrationBuilder.DropTable(
                name: "Rezervacije");

            migrationBuilder.DropTable(
                name: "NivoiObrazovanja");

            migrationBuilder.DropTable(
                name: "Predmeti");

            migrationBuilder.DropTable(
                name: "Ucenici");

            migrationBuilder.DropTable(
                name: "Nastavnici");

            migrationBuilder.DropColumn(
                name: "Avatar",
                table: "Users");

            migrationBuilder.DropColumn(
                name: "Grad",
                table: "Users");

            migrationBuilder.DropColumn(
                name: "Telefon",
                table: "Users");

            migrationBuilder.RenameColumn(
                name: "Uloga",
                table: "Users",
                newName: "Surname");

            migrationBuilder.RenameColumn(
                name: "Prezime",
                table: "Users",
                newName: "Name");

            migrationBuilder.RenameColumn(
                name: "Ime",
                table: "Users",
                newName: "City");

            migrationBuilder.AddColumn<int>(
                name: "RoleId",
                table: "Users",
                type: "int",
                nullable: false,
                defaultValue: 0);

            migrationBuilder.CreateTable(
                name: "Roles",
                columns: table => new
                {
                    Id = table.Column<int>(type: "int", nullable: false)
                        .Annotation("SqlServer:Identity", "1, 1"),
                    Name = table.Column<string>(type: "nvarchar(max)", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_Roles", x => x.Id);
                });

            migrationBuilder.InsertData(
                table: "Roles",
                columns: new[] { "Id", "Name" },
                values: new object[,]
                {
                    { 1, "Nastavnik" },
                    { 2, "Učenik" }
                });

            migrationBuilder.CreateIndex(
                name: "IX_Users_RoleId",
                table: "Users",
                column: "RoleId");

            migrationBuilder.AddForeignKey(
                name: "FK_Users_Roles_RoleId",
                table: "Users",
                column: "RoleId",
                principalTable: "Roles",
                principalColumn: "Id",
                onDelete: ReferentialAction.Cascade);
        }
    }
}
