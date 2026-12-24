#!/bin/sh
set -eu
for id in 01a5630d-261e-4c41-88a7-15fe5bd4fa2b 03dc1bb2-869e-4783-897f-7c7fbc4b395d
do
    docker start "airlock-agent-$id"
done
