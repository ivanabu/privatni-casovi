using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace EFCore.Migrations
{
    /// <inheritdoc />
    public partial class AddSearchIndexes : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AlterColumn<string>(
                name: "Grad",
                table: "Users",
                type: "nvarchar(450)",
                nullable: true,
                oldClrType: typeof(string),
                oldType: "nvarchar(max)",
                oldNullable: true);

            migrationBuilder.AlterColumn<string>(
                name: "Naziv",
                table: "Predmeti",
                type: "nvarchar(450)",
                nullable: false,
                oldClrType: typeof(string),
                oldType: "nvarchar(max)");

            migrationBuilder.CreateIndex(
                name: "IX_Users_Grad",
                table: "Users",
                column: "Grad");

            migrationBuilder.CreateIndex(
                name: "IX_Predmeti_Naziv",
                table: "Predmeti",
                column: "Naziv");

            migrationBuilder.CreateIndex(
                name: "IX_Nastavnici_Ocjena",
                table: "Nastavnici",
                column: "Ocjena");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "IX_Users_Grad",
                table: "Users");

            migrationBuilder.DropIndex(
                name: "IX_Predmeti_Naziv",
                table: "Predmeti");

            migrationBuilder.DropIndex(
                name: "IX_Nastavnici_Ocjena",
                table: "Nastavnici");

            migrationBuilder.AlterColumn<string>(
                name: "Grad",
                table: "Users",
                type: "nvarchar(max)",
                nullable: true,
                oldClrType: typeof(string),
                oldType: "nvarchar(450)",
                oldNullable: true);

            migrationBuilder.AlterColumn<string>(
                name: "Naziv",
                table: "Predmeti",
                type: "nvarchar(max)",
                nullable: false,
                oldClrType: typeof(string),
                oldType: "nvarchar(450)");
        }
    }
}
