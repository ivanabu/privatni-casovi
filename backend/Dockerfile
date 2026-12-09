FROM mcr.microsoft.com/dotnet/sdk:8.0 AS build
WORKDIR /src
COPY Core/Core.csproj Core/
COPY EFCore/EFCore.csproj EFCore/
COPY BusinessLayer/BusinessLayer.csproj BusinessLayer/
COPY API/API.csproj API/
RUN dotnet restore API/API.csproj
COPY . .
RUN dotnet publish API/API.csproj \
    -c Release -o /app/publish --no-restore \
    -m:1 /p:UseSharedCompilation=false

FROM mcr.microsoft.com/dotnet/aspnet:8.0
WORKDIR /app
COPY --from=build /app/publish .
ENV ASPNETCORE_HTTP_PORTS=8080
EXPOSE 8080
USER app
ENTRYPOINT ["dotnet", "API.dll"]
