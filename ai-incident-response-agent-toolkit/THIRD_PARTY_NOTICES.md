# Third-Party Notices & Attribution

This project, **Cloud Detection & Response System (CDR)**, builds upon and extends open-source components originally developed as the **AI Incident Response Agent Toolkit** by **Devel Group · Red Spears Labs**.

## Upstream Project Attribution

* **Original Project:** AI Incident Response Agent Toolkit
* **Original Authors:** Devel Group · Red Spears Labs (https://www.devel.group)
* **License:** Apache License 2.0 (Apache-2.0)
* **Original Repository:** https://github.com/develgroup/ai-incident-response-agent-toolkit

## License Terms

The original code is licensed under the Apache License, Version 2.0 (the "License");
you may not use this file except in compliance with the License.
You may obtain a copy of the License at:

    http://www.apache.org/licenses/LICENSE-2.0

Unless required by applicable law or agreed to in writing, software distributed under the License is distributed on an "AS IS" BASIS, WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied. See the License for the specific language governing permissions and limitations under the License.

The complete text of the Apache 2.0 License is preserved in the [LICENSE](file:///LICENSE) file in the root directory.

## Modifications and CDR Extensions

The original toolkit was refactored and significantly extended for this academic project to create an integrated Cloud Detection & Response (CDR) system:
1. **Simulated Cloud Integration:** Added REST API client (`ir_agent.cloud.client`) and live audit event ingestion (`ir_agent.cloud.collector`) communicating with an external, stateful simulated AWS-like cloud environment (`simulated-cloud/`).
2. **Controlled Attack Controller:** Implemented scenario-driven attack simulation (`ir_agent.cloud.attack_controller`) against the live simulated cloud.
3. **Multi-Stage Detection Engine:** Built a real-time rule detection engine (`detection.engine`) recognizing attack patterns across IAM, Security, and S3.
4. **Event Correlation Engine:** Built a temporal and actor-based correlation engine (`correlation.engine`) linking isolated events into cohesive security incidents.
5. **Local GenAI Bridge & Ollama Integration:** Added bridge (`ir_agent.genai_bridge`) interfacing with a locally hosted Ollama model (`qwen2.5:1.5b`) for autonomous incident investigation, attack narrative reconstruction, and impact assessment.
6. **Human-Approved Containment & Verification:** Implemented staged containment requiring human approval, followed by real state modifications in the simulated cloud and post-containment access-denied verification (`ir_agent.cloud.containment`).
7. **FastAPI Backend & Next.js Analyst Dashboard:** Developed a full-stack web application (`web/api` and `web/frontend`) providing live Server-Sent Events (SSE) streaming, timeline visualizations, ATT&CK mapping, and report downloads.
