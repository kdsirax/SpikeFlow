export interface GraphQLService {
  id: string;
  applicationId: string;
  name: string;
  endpoint: string;
  serverlessEndpoint: string | null;
  kubernetesEndpoint: string | null;
  environment: string;
  createdAt: string;
  updatedAt: string;
}

export interface CreateGraphQLServiceInput {
  applicationId: string;
  name: string;
  endpoint: string;
  serverlessEndpoint?: string | null | undefined;
  kubernetesEndpoint?: string | null | undefined;
  environment: string;
}

export interface UpdateGraphQLServiceInput {
  applicationId?: string | undefined;
  name?: string | undefined;
  endpoint?: string | undefined;
  serverlessEndpoint?: string | null | undefined;
  kubernetesEndpoint?: string | null | undefined;
  environment?: string | undefined;
}
