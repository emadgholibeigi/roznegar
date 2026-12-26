# Optional Rango API integration

This directory contains a separate PHP/MySQL service for the Rango game. It is independent of the Roznegar authentication and synchronization API.

Use separate private configuration files, database accounts, databases, and public entry points for the two services. The Roznegar app does not require the Rango service. Generic setup and endpoint documentation are in [README.md](README.md).
