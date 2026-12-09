using Core.Interfaces;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Logging;
using System.Text.Json;
using WebPush;

namespace API.Services;

public class PushNotificationService
{
    // Jedan dijeljeni klijent (interno drži HttpClient) umjesto novog za svako slanje
    private static readonly WebPushClient Client = new();

    private readonly IPushSubscriptionRepository _repository;
    private readonly VapidDetails? _vapidDetails;
    private readonly ILogger<PushNotificationService> _logger;

    public PushNotificationService(
        IPushSubscriptionRepository repository,
        IConfiguration configuration,
        ILogger<PushNotificationService> logger)
    {
        _repository = repository;
        _logger = logger;

        var subject = configuration["VapidKeys:Subject"];
        var publicKey = configuration["VapidKeys:PublicKey"];
        var privateKey = configuration["VapidKeys:PrivateKey"];

        if (!string.IsNullOrEmpty(subject) && !string.IsNullOrEmpty(publicKey) && !string.IsNullOrEmpty(privateKey))
        {
            _vapidDetails = new VapidDetails(subject, publicKey, privateKey);
        }
        else
        {
            _logger.LogWarning("VapidKeys not fully configured — push notifications are disabled.");
        }
    }

    /// <param name="brojNeprocitanih">
    /// Ako je zadat, service worker (web/src/sw.js) ga upisuje na ikonicu aplikacije
    /// i kad je aplikacija zatvorena.
    /// </param>
    /// <returns>Na koliko uređaja je notifikacija poslata.</returns>
    public async Task<int> SendToUserAsync(int userId, string title, string body, string? url = null, int? brojNeprocitanih = null)
    {
        if (_vapidDetails is null) return 0;

        var subscriptions = await _repository.GetByUserIdAsync(userId);
        if (subscriptions.Count == 0) return 0;
        var poslato = 0;

        // Angular NGSW expects the payload wrapped in a "notification" key.
        // Without this, the service worker receives the push event but never
        // calls showNotification(), so no notification appears (only the badge).
        var payload = JsonSerializer.Serialize(new
        {
            notification = new
            {
                title,
                body,
                icon = "/assets/icons/icon-192x192.png",
                data = new
                {
                    brojNeprocitanih,
                    onActionClick = new
                    {
                        @default = new { operation = "navigateLastFocusedOrOpen", url = url ?? "/poruke" }
                    }
                }
            }
        });

        var staleEndpoints = new List<string>();

        foreach (var sub in subscriptions)
        {
            // Stare pretplate sa nedozvoljenom adresom se ne koriste (i brišu se)
            if (!PushEndpointValidator.IsAllowed(sub.Endpoint))
            {
                staleEndpoints.Add(sub.Endpoint);
                continue;
            }

            try
            {
                var pushSubscription = new PushSubscription(sub.Endpoint, sub.P256dh, sub.Auth);
                await Client.SendNotificationAsync(pushSubscription, payload, _vapidDetails);
                poslato++;
            }
            catch (WebPushException ex) when (ex.StatusCode == System.Net.HttpStatusCode.Gone ||
                                               ex.StatusCode == System.Net.HttpStatusCode.NotFound)
            {
                staleEndpoints.Add(sub.Endpoint);
            }
            catch (Exception ex)
            {
                _logger.LogWarning(ex, "Failed to send push notification to user {UserId}", userId);
            }
        }

        foreach (var endpoint in staleEndpoints)
        {
            await _repository.DeleteByEndpointAsync(endpoint);
        }
        return poslato;
    }
}
