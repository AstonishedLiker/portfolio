# ---- Build stage ----
FROM mcr.microsoft.com/dotnet/sdk:8.0 AS build
WORKDIR /src

# Restore first (cached unless the csproj changes)
COPY Counter.csproj ./
RUN dotnet restore

# Publish
COPY . .
RUN dotnet publish -c Release -o /app/publish --no-restore

# ---- Runtime stage ----
FROM mcr.microsoft.com/dotnet/aspnet:8.0 AS runtime
WORKDIR /app

COPY --from=build /app/publish .

# Offline GeoLite2 country database (bundled; used only for coarse country lookup).
COPY GeoLite2-Country.mmdb /app/GeoLite2-Country.mmdb

ENV PORT=8080
ENV DATABASE_PATH=/data/counter.db
ENV ALLOWED_ORIGIN=*
ENV GEOIP_DB_PATH=/app/GeoLite2-Country.mmdb

# Persistent data directory (mount a volume here in Coolify)
RUN mkdir -p /data
VOLUME ["/data"]

EXPOSE 8080

ENTRYPOINT ["dotnet", "counter.dll"]
