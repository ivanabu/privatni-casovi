using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.SignalR;

namespace API.Hubs;

[Authorize]
public class PorukeHub : Hub
{
    public const string ReceiveMessageEvent = "ReceiveMessage";
    public const string MessagesReadEvent = "MessagesRead";

    public override async Task OnConnectedAsync()
    {
        var userId = Context.User?.FindFirstValue(ClaimTypes.NameIdentifier);
        if (int.TryParse(userId, out var numericUserId))
        {
            await Groups.AddToGroupAsync(Context.ConnectionId, GetUserGroup(numericUserId));
        }

        await base.OnConnectedAsync();
    }

    public static string GetUserGroup(int userId) => $"user:{userId}";
}

public sealed record PorukaHubMessageDto(
    int Id,
    int PosiljalacId,
    int PrimalacId,
    string Tekst,
    DateTime Datum,
    bool Procitana
);

public sealed record PorukaReadHubDto(
    int MessageId,
    int ReaderId,
    int ContactId
);
