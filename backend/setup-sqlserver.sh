#!/bin/bash

# SQL Server Setup Script for macOS
# This script automates the setup of SQL Server using Docker

set -e

echo "========================================="
echo "SQL Server Setup for macOS"
echo "========================================="
echo ""

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# Default values
CONTAINER_NAME="sqlserver"
SA_PASSWORD=""
PORT="1433"
SQL_VERSION="2022-latest"

# Function to check if Docker is installed
check_docker() {
    if ! command -v docker &> /dev/null; then
        echo -e "${RED}Error: Docker is not installed.${NC}"
        echo ""
        echo "Please install Docker Desktop:"
        echo "  brew install --cask docker"
        echo ""
        echo "Or download from: https://www.docker.com/products/docker-desktop"
        exit 1
    fi

    echo -e "${GREEN}✓ Docker is installed${NC}"
}

# Function to check if Docker is running
check_docker_running() {
    if ! docker info &> /dev/null; then
        echo -e "${RED}Error: Docker is not running.${NC}"
        echo ""
        echo "Please start Docker Desktop and try again."
        exit 1
    fi

    echo -e "${GREEN}✓ Docker is running${NC}"
}

# Function to get password from user
get_password() {
    while true; do
        echo ""
        echo "Enter a password for SQL Server SA account:"
        echo "(Must be at least 8 characters with uppercase, lowercase, numbers, and symbols)"
        read -s -p "Password: " SA_PASSWORD
        echo ""
        read -s -p "Confirm password: " SA_PASSWORD_CONFIRM
        echo ""

        if [ "$SA_PASSWORD" != "$SA_PASSWORD_CONFIRM" ]; then
            echo -e "${RED}Passwords do not match. Please try again.${NC}"
            continue
        fi

        # Check password complexity
        if [[ ${#SA_PASSWORD} -lt 8 ]]; then
            echo -e "${RED}Password must be at least 8 characters long.${NC}"
            continue
        fi

        if [[ ! "$SA_PASSWORD" =~ [A-Z] ]] || [[ ! "$SA_PASSWORD" =~ [a-z] ]] || \
           [[ ! "$SA_PASSWORD" =~ [0-9] ]] || [[ ! "$SA_PASSWORD" =~ [^a-zA-Z0-9] ]]; then
            echo -e "${RED}Password must contain uppercase, lowercase, numbers, and symbols.${NC}"
            continue
        fi

        break
    done
}

# Function to check if container already exists
check_existing_container() {
    if docker ps -a --format '{{.Names}}' | grep -q "^${CONTAINER_NAME}$"; then
        echo -e "${YELLOW}Warning: Container '${CONTAINER_NAME}' already exists.${NC}"
        read -p "Do you want to remove it and create a new one? (y/N): " -n 1 -r
        echo ""
        if [[ $REPLY =~ ^[Yy]$ ]]; then
            echo "Stopping and removing existing container..."
            docker stop ${CONTAINER_NAME} 2>/dev/null || true
            docker rm ${CONTAINER_NAME} 2>/dev/null || true
            echo -e "${GREEN}✓ Existing container removed${NC}"
        else
            echo "Exiting without changes."
            exit 0
        fi
    fi
}

# Function to pull and run SQL Server
setup_sqlserver() {
    echo ""
    echo "Pulling SQL Server ${SQL_VERSION} image..."
    docker pull mcr.microsoft.com/mssql/server:${SQL_VERSION}

    echo ""
    echo "Starting SQL Server container..."
    docker run -e "ACCEPT_EULA=Y" \
        -e "MSSQL_SA_PASSWORD=${SA_PASSWORD}" \
        -p ${PORT}:1433 \
        --name ${CONTAINER_NAME} \
        --hostname ${CONTAINER_NAME} \
        -d \
        mcr.microsoft.com/mssql/server:${SQL_VERSION}

    echo ""
    echo "Waiting for SQL Server to start..."
    sleep 10

    # Check if container is running
    if docker ps --format '{{.Names}}' | grep -q "^${CONTAINER_NAME}$"; then
        echo -e "${GREEN}✓ SQL Server is running!${NC}"
    else
        echo -e "${RED}Error: SQL Server failed to start.${NC}"
        echo "Check logs with: docker logs ${CONTAINER_NAME}"
        exit 1
    fi
}

# Function to display connection information
display_connection_info() {
    echo ""
    echo "========================================="
    echo -e "${GREEN}SQL Server Setup Complete!${NC}"
    echo "========================================="
    echo ""
    echo "Connection Details:"
    echo "  Server: localhost,${PORT}"
    echo "  Username: sa"
    echo "  Password: [the password you entered]"
    echo ""
    echo "Connection String for .NET:"
    echo "  Server=localhost,${PORT};Database=YourDatabaseName;User Id=sa;Password=${SA_PASSWORD};TrustServerCertificate=True;"
    echo ""
    echo "Useful Commands:"
    echo "  Start:   docker start ${CONTAINER_NAME}"
    echo "  Stop:    docker stop ${CONTAINER_NAME}"
    echo "  Restart: docker restart ${CONTAINER_NAME}"
    echo "  Logs:    docker logs ${CONTAINER_NAME}"
    echo "  Remove:  docker rm -f ${CONTAINER_NAME}"
    echo ""
}

# Main execution
main() {
    check_docker
    check_docker_running
    check_existing_container
    get_password
    setup_sqlserver
    display_connection_info
}

# Run main function
main
