#!/usr/bin/env bash
set -e

# Run backend
cd /.../DPP_Group17
./scripts/runServices.sh

# Run front end
cd /.../DPP_Group17
./scripts/runFrontend.sh

# Run checks
cd /.../DPP_Group17
./scripts/runChecks.sh