export const typeDefs = `#graphql
  type GraphQLService {
    id: ID!
    applicationId: ID!
    name: String!
    endpoint: String!
    serverlessEndpoint: String
    kubernetesEndpoint: String
    environment: String!
    createdAt: String!
    updatedAt: String!
  }

  input CreateGraphQLServiceInput {
    applicationId: ID!
    name: String!
    endpoint: String!
    serverlessEndpoint: String
    kubernetesEndpoint: String
    environment: String!
  }

  input UpdateGraphQLServiceInput {
    applicationId: ID
    name: String
    endpoint: String
    "Set to null to remove the serverless endpoint."
    serverlessEndpoint: String
    "Set to null to remove the Kubernetes endpoint."
    kubernetesEndpoint: String
    environment: String
  }

  extend type Query {
    graphqlServices: [GraphQLService!]!
    graphqlService(id: ID!): GraphQLService
  }

  extend type Mutation {
    createGraphQLService(input: CreateGraphQLServiceInput!): GraphQLService!
    updateGraphQLService(id: ID!, input: UpdateGraphQLServiceInput!): GraphQLService!
    deleteGraphQLService(id: ID!): Boolean!
  }
`;
