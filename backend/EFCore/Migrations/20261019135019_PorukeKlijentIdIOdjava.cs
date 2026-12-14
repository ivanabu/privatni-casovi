using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace EFCore.Migrations
{
    /// <inheritdoc />
    public partial class PorukeKlijentIdIOdjava : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "IX_Poruke_PosiljalacId",
                table: "Poruke");

            migrationBuilder.AddColumn<bool>(
                name: "OdjavljenOdNovosti",
                table: "Users",
                type: "bit",
                nullable: false,
                defaultValue: false);

            migrationBuilder.AddColumn<string>(
                name: "KlijentId",
                table: "Poruke",
                type: "nvarchar(64)",
                maxLength: 64,
                nullable: true);

            migrationBuilder.CreateIndex(
                name: "IX_Poruke_PosiljalacId_KlijentId",
                table: "Poruke",
                columns: new[] { "PosiljalacId", "KlijentId" },
                unique: true,
                filter: "[KlijentId] IS NOT NULL");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "IX_Poruke_PosiljalacId_KlijentId",
                table: "Poruke");

            migrationBuilder.DropColumn(
                name: "OdjavljenOdNovosti",
                table: "Users");

            migrationBuilder.DropColumn(
                name: "KlijentId",
                table: "Poruke");

            migrationBuilder.CreateIndex(
                name: "IX_Poruke_PosiljalacId",
                table: "Poruke",
                column: "PosiljalacId");
        }
    }
}
