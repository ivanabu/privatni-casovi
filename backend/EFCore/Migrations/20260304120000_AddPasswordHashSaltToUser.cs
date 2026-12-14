using EFCore.Data;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace EFCore.Migrations
{
    /// <summary>
    /// Ova migracija ranije nije imala atribute [DbContext] i [Migration], pa je EF nije vidio i nikad
    /// je nije izvršio — na produkciji su kolone dodate ručno, a nova (prazna) baza ih ne bi imala.
    /// Sada se izvršava, ali idempotentno: kolone se dodaju samo ako već ne postoje,
    /// pa na produkcionoj bazi samo upiše red u __EFMigrationsHistory.
    /// </summary>
    [DbContext(typeof(AppDbContext))]
    [Migration("20260304120000_AddPasswordHashSaltToUser")]
    public partial class AddPasswordHashSaltToUser : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql(
                "IF COL_LENGTH(N'dbo.Users', N'PasswordHash') IS NULL ALTER TABLE [Users] ADD [PasswordHash] nvarchar(max) NULL;");
            migrationBuilder.Sql(
                "IF COL_LENGTH(N'dbo.Users', N'PasswordSalt') IS NULL ALTER TABLE [Users] ADD [PasswordSalt] nvarchar(max) NULL;");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql(
                "IF COL_LENGTH(N'dbo.Users', N'PasswordHash') IS NOT NULL ALTER TABLE [Users] DROP COLUMN [PasswordHash];");
            migrationBuilder.Sql(
                "IF COL_LENGTH(N'dbo.Users', N'PasswordSalt') IS NOT NULL ALTER TABLE [Users] DROP COLUMN [PasswordSalt];");
        }
    }
}
