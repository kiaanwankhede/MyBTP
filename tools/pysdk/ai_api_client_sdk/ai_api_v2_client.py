"""AIAPIV2Client: the AI API v2 of SAP AI Core (scenarios, executables, configurations, deployments, executions, artifacts)."""
from .rest import RestClient
from .resources import (ArtifactClient, ConfigurationClient, DeploymentClient, ExecutableClient, ExecutionClient,
                        HealthzClient, MetricsClient, ModelClient, ScenarioClient)


class AIAPIV2Client:
    def __init__(self, base_url, auth_url=None, client_id=None, client_secret=None, cert_str=None, key_str=None,
                 cert_file_path=None, key_file_path=None, token_creator=None, resource_group=None, read_timeout=60,
                 connect_timeout=60, num_request_retries=5):
        self.rest_client = RestClient(base_url, auth_url, client_id, client_secret, token_creator, resource_group)
        self.base_url = self.rest_client.base_url
        self.resource_group = resource_group
        self.scenario = ScenarioClient(self.rest_client)
        self.executable = ExecutableClient(self.rest_client)
        self.model = ModelClient(self.rest_client)
        self.configuration = ConfigurationClient(self.rest_client)
        self.deployment = DeploymentClient(self.rest_client)
        self.execution = ExecutionClient(self.rest_client)
        self.artifact = ArtifactClient(self.rest_client)
        self.metrics = MetricsClient(self.rest_client)
        self.healthz = HealthzClient(self.rest_client)
