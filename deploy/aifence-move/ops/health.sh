#!/bin/bash
set -eu
cd "$(dirname "$(realpath "$0")")"
exec flock -n -o health.lock /usr/bin/python3 health.py
