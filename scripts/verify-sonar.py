"""Verify server-side measurements for the exact submitted OriginWarrant analysis."""

import json
import os
import sys
from pathlib import Path
from urllib import error, parse, request

PROJECT = "originwarrant"
MINIMUM_RATINGS = {"reliability_rating", "security_rating", "sqale_rating"}
METRICS = (
    "coverage,new_coverage,duplicated_lines_density,new_duplicated_lines_density,"
    "reliability_rating,security_rating,sqale_rating,violations,security_hotspots,"
    "security_hotspots_reviewed"
)


def api_reader(base, token):
    """Keep the credential in an unredirected header for the configured server."""
    def read_api(path, **params):
        url = f"{base}/api/{path}?{parse.urlencode(params)}"
        request_data = request.Request(url)
        request_data.add_unredirected_header("Authorization", f"Bearer {token}")
        try:
            with request.urlopen(request_data, timeout=15) as response:
                return json.load(response)
        except error.HTTPError as failure:
            raise ValueError(f"{path} returned HTTP {failure.code}") from None

    return read_api


def measure_value(entry):
    return float(entry.get("value", entry.get("period", {}).get("value")))


def check_metrics(measures):
    required = {"coverage", "duplicated_lines_density"} | MINIMUM_RATINGS
    if not required.issubset(measures):
        return False
    coverage = all(measures[key] > 90 for key in ("coverage", "new_coverage") if key in measures)
    duplication = all(
        measures[key] < 1
        for key in ("duplicated_lines_density", "new_duplicated_lines_density")
        if key in measures
    )
    hotspots = measures.get("security_hotspots") == 0 or measures.get("security_hotspots_reviewed") == 100
    return (
        coverage and duplication and hotspots and measures.get("violations") == 0
        and all(measures[key] == 1 for key in MINIMUM_RATINGS)
    )


def verify(report, url, token):
    submitted = {
        key: value
        for key, separator, value in (line.partition("=") for line in report.read_text().splitlines())
        if separator
    }
    if submitted["projectKey"] != PROJECT or submitted["serverUrl"].rstrip("/") != url:
        raise ValueError("Scanner report belongs to a different project or server")
    read = api_reader(url, token)
    task = read("ce/task", id=submitted["ceTaskId"])["task"]
    if task["status"] != "SUCCESS" or task["componentKey"] != PROJECT:
        raise ValueError(f"Server task status is {task['status']}")
    analysis_id = task["analysisId"]

    def latest():
        return read("project_analyses/search", project=PROJECT, ps=1)["analyses"][0]

    if latest()["key"] != analysis_id:
        raise ValueError("Another analysis replaced the submitted task")
    assignment = read("qualitygates/get_by_project", project=PROJECT)["qualityGate"]
    gate = read("qualitygates/project_status", analysisId=analysis_id)["projectStatus"]
    raw_metrics = read("measures/component", component=PROJECT, metricKeys=METRICS)
    measures = {entry["metric"]: measure_value(entry) for entry in raw_metrics["component"]["measures"]}
    hotspots = read("hotspots/search", projectKey=PROJECT, status="TO_REVIEW", ps=1)["paging"]["total"]
    last = latest()
    if last["key"] != analysis_id:
        raise ValueError("Server measures changed during verification")
    return {
        "analysis": analysis_id,
        "timestamp": last["date"],
        "task": task["id"],
        "gate": assignment["name"],
        "explicitAssignment": assignment["default"] is False,
        "gateStatus": gate["status"],
        "gateConditions": gate["conditions"],
        "measures": measures,
        "unavailableMeasures": sorted(set(METRICS.split(",")) - measures.keys()),
        "hotspotsToReview": hotspots,
        "passed": (
            gate["status"] == "OK" and assignment["name"] == "PublicProjects"
            and assignment["default"] is False and hotspots == 0 and check_metrics(measures)
        ),
    }


if __name__ == "__main__":
    try:
        results = verify(Path(sys.argv[1]), os.environ["SONAR_HOST_URL"].rstrip("/"), os.environ["SONAR_TOKEN"])
        print(json.dumps(results, indent=2))
        sys.exit(0 if results["passed"] else 1)
    except (IndexError, KeyError, ValueError, OSError) as exc:
        sys.exit(f"SonarQube verification failed: {exc}")
