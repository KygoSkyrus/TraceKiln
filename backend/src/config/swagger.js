const swaggerJsdoc = require('swagger-jsdoc');

const errorResponse = (description) => ({
  description,
  content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } },
});

const paginationParams = [
  { name: 'page', in: 'query', schema: { type: 'integer', minimum: 1, default: 1 } },
  { name: 'limit', in: 'query', schema: { type: 'integer', minimum: 1, maximum: 100, default: 20 } },
  { name: 'sortBy', in: 'query', schema: { type: 'string' } },
  { name: 'order', in: 'query', schema: { type: 'string', enum: ['asc', 'desc'] } },
];

const listResponse = (schemaRef, description = 'Paginated list') => ({
  description,
  content: {
    'application/json': {
      schema: {
        type: 'object',
        properties: {
          data: { type: 'array', items: { $ref: schemaRef } },
          meta: { $ref: '#/components/schemas/Pagination' },
        },
      },
    },
  },
});

const dataResponse = (schemaRef, description = 'Success') => ({
  description,
  content: {
    'application/json': {
      schema: { type: 'object', properties: { data: { $ref: schemaRef } } },
    },
  },
});

const security = [{ bearerAuth: [] }];

const definition = {
  openapi: '3.0.3',
  info: {
    title: 'Test Case Management API',
    version: '1.0.0',
    description:
      'REST API for the Test Case Management system. All endpoints except health, register and login require a JWT bearer token. Role requirements are listed per endpoint.',
  },
  servers: [{ url: '/api', description: 'API root' }],
  tags: [
    { name: 'Auth' },
    { name: 'Users' },
    { name: 'Projects' },
    { name: 'Test cases' },
    { name: 'Suites' },
    { name: 'Executions' },
    { name: 'Defects' },
    { name: 'Analytics' },
    { name: 'Health' },
  ],
  components: {
    securitySchemes: {
      bearerAuth: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' },
    },
    schemas: {
      Error: {
        type: 'object',
        properties: {
          error: {
            type: 'object',
            properties: {
              code: { type: 'string', example: 'VALIDATION_ERROR' },
              message: { type: 'string', example: 'Validation failed' },
              details: { type: 'array', items: { type: 'object' } },
            },
          },
        },
      },
      Pagination: {
        type: 'object',
        properties: {
          page: { type: 'integer' },
          limit: { type: 'integer' },
          total: { type: 'integer' },
          totalPages: { type: 'integer' },
          hasNext: { type: 'boolean' },
        },
      },
      User: {
        type: 'object',
        properties: {
          id: { type: 'integer' },
          name: { type: 'string' },
          email: { type: 'string', format: 'email' },
          role: { type: 'string', enum: ['admin', 'test-lead', 'tester', 'read-only'] },
          is_active: { type: 'boolean' },
          created_at: { type: 'string', format: 'date-time' },
        },
      },
      AuthResponse: {
        type: 'object',
        properties: {
          user: { $ref: '#/components/schemas/User' },
          token: { type: 'string' },
        },
      },
      Project: {
        type: 'object',
        properties: {
          id: { type: 'integer' },
          name: { type: 'string' },
          description: { type: 'string' },
          version: { type: 'string' },
          status: { type: 'string', enum: ['active', 'on_hold', 'archived'] },
          created_by: { type: 'integer' },
          created_at: { type: 'string', format: 'date-time' },
          updated_at: { type: 'string', format: 'date-time' },
          member_count: { type: 'integer' },
          test_case_count: { type: 'integer' },
          members: { type: 'array', items: { $ref: '#/components/schemas/User' } },
        },
      },
      TestStep: {
        type: 'object',
        properties: {
          id: { type: 'integer' },
          step_number: { type: 'integer' },
          action: { type: 'string' },
          expected_result: { type: 'string' },
        },
      },
      TestCase: {
        type: 'object',
        properties: {
          id: { type: 'integer' },
          project_id: { type: 'integer' },
          title: { type: 'string' },
          description: { type: 'string' },
          priority: { type: 'string', enum: ['low', 'medium', 'high', 'critical'] },
          type: {
            type: 'string',
            enum: ['functional', 'integration', 'regression', 'smoke', 'ui', 'api'],
          },
          preconditions: { type: 'string' },
          postconditions: { type: 'string' },
          tags: { type: 'array', items: { type: 'string' } },
          steps: { type: 'array', items: { $ref: '#/components/schemas/TestStep' } },
          created_by: { type: 'integer' },
          created_at: { type: 'string', format: 'date-time' },
          updated_at: { type: 'string', format: 'date-time' },
        },
      },
      Suite: {
        type: 'object',
        properties: {
          id: { type: 'integer' },
          project_id: { type: 'integer' },
          name: { type: 'string' },
          description: { type: 'string' },
          case_count: { type: 'integer' },
          created_at: { type: 'string', format: 'date-time' },
        },
      },
      Execution: {
        type: 'object',
        properties: {
          id: { type: 'integer' },
          test_case_id: { type: 'integer' },
          project_id: { type: 'integer' },
          suite_id: { type: 'integer', nullable: true },
          run_id: { type: 'string', format: 'uuid', nullable: true },
          assigned_to: { type: 'integer', nullable: true },
          executed_by: { type: 'integer', nullable: true },
          status: { type: 'string', enum: ['pending', 'pass', 'fail', 'blocked', 'skipped'] },
          comment: { type: 'string' },
          executed_at: { type: 'string', format: 'date-time', nullable: true },
          created_at: { type: 'string', format: 'date-time' },
        },
      },
      Defect: {
        type: 'object',
        properties: {
          id: { type: 'integer' },
          project_id: { type: 'integer' },
          execution_id: { type: 'integer', nullable: true },
          test_case_id: { type: 'integer', nullable: true },
          title: { type: 'string' },
          description: { type: 'string' },
          severity: { type: 'string', enum: ['low', 'medium', 'high', 'critical'] },
          status: {
            type: 'string',
            enum: ['open', 'in_progress', 'resolved', 'closed', 'reopened'],
          },
          reported_by: { type: 'integer' },
          created_at: { type: 'string', format: 'date-time' },
        },
      },
    },
    responses: {
      Unauthorized: errorResponse('Authentication required (401)'),
      Forbidden: errorResponse('Insufficient role or project membership (403)'),
      NotFound: errorResponse('Resource not found (404)'),
      ValidationError: errorResponse('Validation failed (400)'),
      RateLimited: errorResponse('Rate limit exceeded (429)'),
    },
  },
  security,
  paths: {
    '/health': {
      get: {
        tags: ['Health'],
        summary: 'Health check',
        security: [],
        responses: { 200: { description: 'Database reachable' }, 503: { description: 'Database down' } },
      },
    },
    '/auth/register': {
      post: {
        tags: ['Auth'],
        summary: 'Register a tester account',
        security: [],
        description: 'Self-registration always creates a tester. Rate limited to 5 requests / 15 minutes per IP.',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['name', 'email', 'password'],
                properties: {
                  name: { type: 'string', minLength: 2, maxLength: 120 },
                  email: { type: 'string', format: 'email' },
                  password: { type: 'string', description: '8+ chars with upper, lower, number and symbol' },
                },
              },
            },
          },
        },
        responses: {
          201: dataResponse('#/components/schemas/AuthResponse', 'Registered'),
          400: { $ref: '#/components/responses/ValidationError' },
          409: errorResponse('Email already registered'),
          429: { $ref: '#/components/responses/RateLimited' },
        },
      },
    },
    '/auth/login': {
      post: {
        tags: ['Auth'],
        summary: 'Log in and receive a JWT',
        security: [],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['email', 'password'],
                properties: {
                  email: { type: 'string', format: 'email' },
                  password: { type: 'string' },
                },
              },
            },
          },
        },
        responses: {
          200: dataResponse('#/components/schemas/AuthResponse'),
          401: errorResponse('Invalid credentials'),
          403: errorResponse('Account deactivated'),
          429: { $ref: '#/components/responses/RateLimited' },
        },
      },
    },
    '/auth/me': {
      get: {
        tags: ['Auth'],
        summary: 'Current user',
        responses: { 200: dataResponse('#/components/schemas/User'), 401: { $ref: '#/components/responses/Unauthorized' } },
      },
    },
    '/users': {
      get: {
        tags: ['Users'],
        summary: 'List users (admin only)',
        parameters: [
          ...paginationParams,
          { name: 'role', in: 'query', schema: { type: 'string' } },
          { name: 'q', in: 'query', schema: { type: 'string' } },
        ],
        responses: {
          200: listResponse('#/components/schemas/User'),
          401: { $ref: '#/components/responses/Unauthorized' },
          403: { $ref: '#/components/responses/Forbidden' },
        },
      },
    },
    '/users/assignable': {
      get: {
        tags: ['Users'],
        summary: 'List active users that can be assigned work (admin, test-lead)',
        responses: {
          200: dataResponse('#/components/schemas/User'),
          401: { $ref: '#/components/responses/Unauthorized' },
          403: { $ref: '#/components/responses/Forbidden' },
        },
      },
    },
    '/users/{id}/role': {
      patch: {
        tags: ['Users'],
        summary: 'Change a user role (admin only)',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['role'],
                properties: { role: { type: 'string', enum: ['admin', 'test-lead', 'tester', 'read-only'] } },
              },
            },
          },
        },
        responses: {
          200: dataResponse('#/components/schemas/User'),
          400: { $ref: '#/components/responses/ValidationError' },
          403: { $ref: '#/components/responses/Forbidden' },
          404: { $ref: '#/components/responses/NotFound' },
        },
      },
    },
    '/users/{id}/status': {
      patch: {
        tags: ['Users'],
        summary: 'Activate or deactivate a user (admin only)',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['isActive'],
                properties: { isActive: { type: 'boolean' } },
              },
            },
          },
        },
        responses: {
          200: dataResponse('#/components/schemas/User'),
          400: { $ref: '#/components/responses/ValidationError' },
          403: { $ref: '#/components/responses/Forbidden' },
          404: { $ref: '#/components/responses/NotFound' },
        },
      },
    },
    '/projects': {
      get: {
        tags: ['Projects'],
        summary: 'List projects visible to the caller',
        parameters: [
          ...paginationParams,
          { name: 'status', in: 'query', schema: { type: 'string', enum: ['active', 'on_hold', 'archived'] } },
          { name: 'q', in: 'query', schema: { type: 'string' } },
        ],
        responses: {
          200: listResponse('#/components/schemas/Project'),
          401: { $ref: '#/components/responses/Unauthorized' },
        },
      },
      post: {
        tags: ['Projects'],
        summary: 'Create a project (admin, test-lead)',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['name'],
                properties: {
                  name: { type: 'string' },
                  description: { type: 'string' },
                  version: { type: 'string' },
                  status: { type: 'string', enum: ['active', 'on_hold', 'archived'] },
                },
              },
            },
          },
        },
        responses: {
          201: dataResponse('#/components/schemas/Project'),
          400: { $ref: '#/components/responses/ValidationError' },
          403: { $ref: '#/components/responses/Forbidden' },
        },
      },
    },
    '/projects/{id}': {
      get: {
        tags: ['Projects'],
        summary: 'Project detail with members',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }],
        responses: {
          200: dataResponse('#/components/schemas/Project'),
          401: { $ref: '#/components/responses/Unauthorized' },
          403: { $ref: '#/components/responses/Forbidden' },
          404: { $ref: '#/components/responses/NotFound' },
        },
      },
      put: {
        tags: ['Projects'],
        summary: 'Update a project (admin, test-lead member)',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                properties: {
                  name: { type: 'string' },
                  description: { type: 'string' },
                  version: { type: 'string' },
                  status: { type: 'string', enum: ['active', 'on_hold', 'archived'] },
                },
              },
            },
          },
        },
        responses: {
          200: dataResponse('#/components/schemas/Project'),
          400: { $ref: '#/components/responses/ValidationError' },
          403: { $ref: '#/components/responses/Forbidden' },
          404: { $ref: '#/components/responses/NotFound' },
        },
      },
    },
    '/projects/{id}/members': {
      get: {
        tags: ['Projects'],
        summary: 'List project members',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }],
        responses: {
          200: dataResponse('#/components/schemas/User'),
          403: { $ref: '#/components/responses/Forbidden' },
          404: { $ref: '#/components/responses/NotFound' },
        },
      },
      post: {
        tags: ['Projects'],
        summary: 'Add a member (admin, test-lead)',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: { type: 'object', required: ['userId'], properties: { userId: { type: 'integer' } } },
            },
          },
        },
        responses: {
          201: dataResponse('#/components/schemas/User'),
          400: { $ref: '#/components/responses/ValidationError' },
          403: { $ref: '#/components/responses/Forbidden' },
        },
      },
    },
    '/projects/{id}/members/{userId}': {
      delete: {
        tags: ['Projects'],
        summary: 'Remove a member (admin, test-lead)',
        parameters: [
          { name: 'id', in: 'path', required: true, schema: { type: 'integer' } },
          { name: 'userId', in: 'path', required: true, schema: { type: 'integer' } },
        ],
        responses: {
          200: dataResponse('#/components/schemas/User'),
          403: { $ref: '#/components/responses/Forbidden' },
          404: { $ref: '#/components/responses/NotFound' },
        },
      },
    },
    '/testcases': {
      get: {
        tags: ['Test cases'],
        summary: 'List test cases with filters and full-text search',
        parameters: [
          ...paginationParams,
          { name: 'projectId', in: 'query', schema: { type: 'integer' } },
          { name: 'priority', in: 'query', schema: { type: 'string' } },
          { name: 'type', in: 'query', schema: { type: 'string' } },
          { name: 'tags', in: 'query', schema: { type: 'string' }, description: 'Comma-separated tags' },
          { name: 'suiteId', in: 'query', schema: { type: 'integer' } },
          { name: 'q', in: 'query', schema: { type: 'string' } },
        ],
        responses: {
          200: listResponse('#/components/schemas/TestCase'),
          401: { $ref: '#/components/responses/Unauthorized' },
        },
      },
      post: {
        tags: ['Test cases'],
        summary: 'Create a test case with steps (admin, test-lead)',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['projectId', 'title'],
                properties: {
                  projectId: { type: 'integer' },
                  title: { type: 'string', maxLength: 200 },
                  description: { type: 'string' },
                  priority: { type: 'string', enum: ['low', 'medium', 'high', 'critical'] },
                  type: {
                    type: 'string',
                    enum: ['functional', 'integration', 'regression', 'smoke', 'ui', 'api'],
                  },
                  preconditions: { type: 'string' },
                  postconditions: { type: 'string' },
                  tags: { type: 'array', items: { type: 'string' } },
                  steps: {
                    type: 'array',
                    items: {
                      type: 'object',
                      required: ['action', 'expectedResult'],
                      properties: { action: { type: 'string' }, expectedResult: { type: 'string' } },
                    },
                  },
                },
              },
            },
          },
        },
        responses: {
          201: dataResponse('#/components/schemas/TestCase'),
          400: { $ref: '#/components/responses/ValidationError' },
          403: { $ref: '#/components/responses/Forbidden' },
          429: { $ref: '#/components/responses/RateLimited' },
        },
      },
    },
    '/testcases/export': {
      get: {
        tags: ['Test cases'],
        summary: 'Export filtered test cases as CSV (all roles)',
        parameters: [
          { name: 'projectId', in: 'query', required: true, schema: { type: 'integer' } },
          { name: 'priority', in: 'query', schema: { type: 'string' } },
          { name: 'type', in: 'query', schema: { type: 'string' } },
          { name: 'tags', in: 'query', schema: { type: 'string' } },
          { name: 'q', in: 'query', schema: { type: 'string' } },
        ],
        responses: {
          200: { description: 'CSV file', content: { 'text/csv': { schema: { type: 'string' } } } },
          401: { $ref: '#/components/responses/Unauthorized' },
        },
      },
    },
    '/testcases/bulk': {
      post: {
        tags: ['Test cases'],
        summary: 'Bulk delete, change priority, or add to suite (admin, test-lead)',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['action', 'ids'],
                properties: {
                  action: { type: 'string', enum: ['delete', 'updatePriority', 'assignToSuite'] },
                  ids: { type: 'array', items: { type: 'integer' }, maxItems: 100 },
                  priority: { type: 'string' },
                  suiteId: { type: 'integer' },
                },
              },
            },
          },
        },
        responses: {
          200: { description: 'Bulk operation result' },
          400: { $ref: '#/components/responses/ValidationError' },
          403: { $ref: '#/components/responses/Forbidden' },
          429: { $ref: '#/components/responses/RateLimited' },
        },
      },
    },
    '/testcases/{id}': {
      get: {
        tags: ['Test cases'],
        summary: 'Test case detail with steps',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }],
        responses: {
          200: dataResponse('#/components/schemas/TestCase'),
          403: { $ref: '#/components/responses/Forbidden' },
          404: { $ref: '#/components/responses/NotFound' },
        },
      },
      put: {
        tags: ['Test cases'],
        summary: 'Update a test case and replace steps (admin, test-lead)',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                properties: {
                  title: { type: 'string' },
                  description: { type: 'string' },
                  priority: { type: 'string' },
                  type: { type: 'string' },
                  preconditions: { type: 'string' },
                  postconditions: { type: 'string' },
                  tags: { type: 'array', items: { type: 'string' } },
                  steps: { type: 'array', items: { type: 'object' } },
                },
              },
            },
          },
        },
        responses: {
          200: dataResponse('#/components/schemas/TestCase'),
          400: { $ref: '#/components/responses/ValidationError' },
          403: { $ref: '#/components/responses/Forbidden' },
          404: { $ref: '#/components/responses/NotFound' },
        },
      },
      delete: {
        tags: ['Test cases'],
        summary: 'Delete a test case (admin, test-lead)',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }],
        responses: {
          200: { description: 'Deleted' },
          403: { $ref: '#/components/responses/Forbidden' },
          404: { $ref: '#/components/responses/NotFound' },
        },
      },
    },
    '/suites': {
      get: {
        tags: ['Suites'],
        summary: 'List suites with case counts (cached 30 min)',
        parameters: [
          ...paginationParams,
          { name: 'projectId', in: 'query', schema: { type: 'integer' } },
          { name: 'q', in: 'query', schema: { type: 'string' } },
        ],
        responses: { 200: listResponse('#/components/schemas/Suite') },
      },
      post: {
        tags: ['Suites'],
        summary: 'Create a suite (admin, test-lead)',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['projectId', 'name'],
                properties: {
                  projectId: { type: 'integer' },
                  name: { type: 'string' },
                  description: { type: 'string' },
                },
              },
            },
          },
        },
        responses: {
          201: dataResponse('#/components/schemas/Suite'),
          400: { $ref: '#/components/responses/ValidationError' },
          403: { $ref: '#/components/responses/Forbidden' },
        },
      },
    },
    '/suites/{id}': {
      get: {
        tags: ['Suites'],
        summary: 'Suite detail with ordered cases',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }],
        responses: { 200: dataResponse('#/components/schemas/Suite'), 404: { $ref: '#/components/responses/NotFound' } },
      },
      put: {
        tags: ['Suites'],
        summary: 'Update a suite (admin, test-lead)',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: { type: 'object', properties: { name: { type: 'string' }, description: { type: 'string' } } },
            },
          },
        },
        responses: {
          200: dataResponse('#/components/schemas/Suite'),
          403: { $ref: '#/components/responses/Forbidden' },
          404: { $ref: '#/components/responses/NotFound' },
        },
      },
      delete: {
        tags: ['Suites'],
        summary: 'Delete a suite (admin, test-lead)',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }],
        responses: { 200: { description: 'Deleted' }, 403: { $ref: '#/components/responses/Forbidden' } },
      },
    },
    '/suites/{id}/cases': {
      post: {
        tags: ['Suites'],
        summary: 'Add test cases to a suite (admin, test-lead)',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['testCaseIds'],
                properties: { testCaseIds: { type: 'array', items: { type: 'integer' } } },
              },
            },
          },
        },
        responses: {
          201: { description: 'Updated case list' },
          400: { $ref: '#/components/responses/ValidationError' },
          403: { $ref: '#/components/responses/Forbidden' },
        },
      },
    },
    '/suites/{id}/cases/{testCaseId}': {
      delete: {
        tags: ['Suites'],
        summary: 'Remove a case from a suite (admin, test-lead)',
        parameters: [
          { name: 'id', in: 'path', required: true, schema: { type: 'integer' } },
          { name: 'testCaseId', in: 'path', required: true, schema: { type: 'integer' } },
        ],
        responses: {
          200: { description: 'Updated case list' },
          403: { $ref: '#/components/responses/Forbidden' },
          404: { $ref: '#/components/responses/NotFound' },
        },
      },
    },
    '/suites/{id}/execute': {
      post: {
        tags: ['Suites'],
        summary: 'Create a pending execution for every case in the suite (admin, test-lead, tester)',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }],
        requestBody: {
          content: {
            'application/json': {
              schema: { type: 'object', properties: { assignedTo: { type: 'integer', nullable: true } } },
            },
          },
        },
        responses: {
          201: { description: 'Run id and created executions' },
          400: { $ref: '#/components/responses/ValidationError' },
          403: { $ref: '#/components/responses/Forbidden' },
          429: { $ref: '#/components/responses/RateLimited' },
        },
      },
    },
    '/suites/{id}/report': {
      get: {
        tags: ['Suites'],
        summary: 'Suite status report, pass rate, last run and per-case latest result',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }],
        responses: { 200: { description: 'Report' }, 404: { $ref: '#/components/responses/NotFound' } },
      },
    },
    '/testexecutions': {
      get: {
        tags: ['Executions'],
        summary: 'List executions with filters',
        parameters: [
          ...paginationParams,
          { name: 'projectId', in: 'query', schema: { type: 'integer' } },
          {
            name: 'status',
            in: 'query',
            schema: { type: 'string', enum: ['pending', 'pass', 'fail', 'blocked', 'skipped'] },
          },
          { name: 'assignedTo', in: 'query', schema: { type: 'string' }, description: 'User id or "me"' },
          { name: 'testCaseId', in: 'query', schema: { type: 'integer' } },
          { name: 'suiteId', in: 'query', schema: { type: 'integer' } },
          { name: 'runId', in: 'query', schema: { type: 'string', format: 'uuid' } },
          { name: 'from', in: 'query', schema: { type: 'string', format: 'date' } },
          { name: 'to', in: 'query', schema: { type: 'string', format: 'date' } },
        ],
        responses: { 200: listResponse('#/components/schemas/Execution') },
      },
      post: {
        tags: ['Executions'],
        summary: 'Alias of /testexecutions/assign (admin, test-lead, tester)',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['testCaseIds', 'assignedTo'],
                properties: {
                  testCaseIds: { type: 'array', items: { type: 'integer' } },
                  assignedTo: { type: 'integer' },
                  suiteId: { type: 'integer' },
                },
              },
            },
          },
        },
        responses: {
          201: { description: 'Created pending executions' },
          400: { $ref: '#/components/responses/ValidationError' },
          403: { $ref: '#/components/responses/Forbidden' },
          429: { $ref: '#/components/responses/RateLimited' },
        },
      },
    },
    '/testexecutions/assign': {
      post: {
        tags: ['Executions'],
        summary: 'Assign test cases to a tester, creating pending executions (admin, test-lead, tester)',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['testCaseIds', 'assignedTo'],
                properties: {
                  testCaseIds: { type: 'array', items: { type: 'integer' }, maxItems: 100 },
                  assignedTo: { type: 'integer' },
                  suiteId: { type: 'integer' },
                },
              },
            },
          },
        },
        responses: {
          201: { description: 'Run id and pending executions' },
          400: { $ref: '#/components/responses/ValidationError' },
          403: { $ref: '#/components/responses/Forbidden' },
          429: { $ref: '#/components/responses/RateLimited' },
        },
      },
    },
    '/testexecutions/progress': {
      get: {
        tags: ['Executions'],
        summary: 'Completion progress for a project, suite or run',
        parameters: [
          { name: 'projectId', in: 'query', schema: { type: 'integer' } },
          { name: 'suiteId', in: 'query', schema: { type: 'integer' } },
          { name: 'runId', in: 'query', schema: { type: 'string', format: 'uuid' } },
        ],
        responses: { 200: { description: 'Progress totals' } },
      },
    },
    '/testexecutions/{id}': {
      get: {
        tags: ['Executions'],
        summary: 'Execution detail with test case steps',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }],
        responses: {
          200: dataResponse('#/components/schemas/Execution'),
          403: { $ref: '#/components/responses/Forbidden' },
          404: { $ref: '#/components/responses/NotFound' },
        },
      },
      patch: {
        tags: ['Executions'],
        summary: 'Record a result (admin, test-lead, assigned tester)',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['status'],
                properties: {
                  status: { type: 'string', enum: ['pass', 'fail', 'blocked', 'skipped'] },
                  comment: { type: 'string', maxLength: 5000 },
                },
              },
            },
          },
        },
        responses: {
          200: dataResponse('#/components/schemas/Execution'),
          400: { $ref: '#/components/responses/ValidationError' },
          403: { $ref: '#/components/responses/Forbidden' },
          404: { $ref: '#/components/responses/NotFound' },
          429: { $ref: '#/components/responses/RateLimited' },
        },
      },
    },
    '/testexecutions/{id}/history': {
      get: {
        tags: ['Executions'],
        summary: 'Paginated execution history (lazy loaded in the UI)',
        parameters: [
          { name: 'id', in: 'path', required: true, schema: { type: 'integer' } },
          { name: 'page', in: 'query', schema: { type: 'integer' } },
          { name: 'limit', in: 'query', schema: { type: 'integer' } },
        ],
        responses: { 200: { description: 'History entries' } },
      },
    },
    '/testexecutions/{id}/comments': {
      get: {
        tags: ['Executions'],
        summary: 'List comments (all roles)',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }],
        responses: { 200: { description: 'Comments' } },
      },
      post: {
        tags: ['Executions'],
        summary: 'Add a comment (admin, test-lead, tester)',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: { type: 'object', required: ['body'], properties: { body: { type: 'string', maxLength: 2000 } } },
            },
          },
        },
        responses: {
          201: { description: 'Comment created' },
          403: { $ref: '#/components/responses/Forbidden' },
          404: { $ref: '#/components/responses/NotFound' },
        },
      },
    },
    '/testexecutions/{id}/attachments': {
      get: {
        tags: ['Executions'],
        summary: 'List attachments (all roles)',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }],
        responses: { 200: { description: 'Attachment metadata' } },
      },
      post: {
        tags: ['Executions'],
        summary: 'Upload an attachment (admin, test-lead, tester; max 5 MB)',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }],
        requestBody: {
          required: true,
          content: {
            'multipart/form-data': {
              schema: {
                type: 'object',
                properties: { file: { type: 'string', format: 'binary' } },
              },
            },
          },
        },
        responses: {
          201: { description: 'Attachment metadata' },
          400: { $ref: '#/components/responses/ValidationError' },
          413: { description: 'File too large' },
        },
      },
    },
    '/testexecutions/{id}/attachments/{attachmentId}/download': {
      get: {
        tags: ['Executions'],
        summary: 'Authenticated attachment download',
        parameters: [
          { name: 'id', in: 'path', required: true, schema: { type: 'integer' } },
          { name: 'attachmentId', in: 'path', required: true, schema: { type: 'integer' } },
        ],
        responses: { 200: { description: 'File stream' }, 404: { $ref: '#/components/responses/NotFound' } },
      },
    },
    '/defects': {
      get: {
        tags: ['Defects'],
        summary: 'List defects visible to the caller',
        parameters: [
          ...paginationParams,
          { name: 'projectId', in: 'query', schema: { type: 'integer' } },
          { name: 'severity', in: 'query', schema: { type: 'string' } },
          { name: 'status', in: 'query', schema: { type: 'string' } },
          { name: 'testCaseId', in: 'query', schema: { type: 'integer' } },
          { name: 'q', in: 'query', schema: { type: 'string' } },
        ],
        responses: { 200: listResponse('#/components/schemas/Defect') },
      },
      post: {
        tags: ['Defects'],
        summary: 'Create a defect; when linked to an execution it must be failed (admin, test-lead, tester)',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['projectId', 'title'],
                properties: {
                  projectId: { type: 'integer' },
                  executionId: { type: 'integer' },
                  testCaseId: { type: 'integer' },
                  title: { type: 'string', maxLength: 240 },
                  description: { type: 'string' },
                  severity: { type: 'string', enum: ['low', 'medium', 'high', 'critical'] },
                  status: { type: 'string' },
                },
              },
            },
          },
        },
        responses: {
          201: dataResponse('#/components/schemas/Defect'),
          400: { $ref: '#/components/responses/ValidationError' },
          403: { $ref: '#/components/responses/Forbidden' },
        },
      },
    },
    '/defects/{id}': {
      get: {
        tags: ['Defects'],
        summary: 'Defect detail',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }],
        responses: { 200: dataResponse('#/components/schemas/Defect'), 404: { $ref: '#/components/responses/NotFound' } },
      },
      patch: {
        tags: ['Defects'],
        summary: 'Update defect status or fields (admin, test-lead, tester)',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                properties: {
                  title: { type: 'string' },
                  description: { type: 'string' },
                  severity: { type: 'string' },
                  status: { type: 'string' },
                },
              },
            },
          },
        },
        responses: {
          200: dataResponse('#/components/schemas/Defect'),
          403: { $ref: '#/components/responses/Forbidden' },
          404: { $ref: '#/components/responses/NotFound' },
        },
      },
    },
    '/analytics/summary': {
      get: {
        tags: ['Analytics'],
        summary: 'Totals, pass rate, coverage and open defects (cached 15 min)',
        parameters: [
          { name: 'projectId', in: 'query', schema: { type: 'integer' } },
          { name: 'days', in: 'query', schema: { type: 'integer' } },
        ],
        responses: {
          200: { description: 'Summary metrics' },
          429: { $ref: '#/components/responses/RateLimited' },
        },
      },
    },
    '/analytics/trends': {
      get: {
        tags: ['Analytics'],
        summary: 'Daily pass/fail/blocked/skipped counts for the last N days',
        parameters: [
          { name: 'projectId', in: 'query', schema: { type: 'integer' } },
          { name: 'days', in: 'query', schema: { type: 'integer', default: 30 } },
        ],
        responses: { 200: { description: 'Trend series' }, 429: { $ref: '#/components/responses/RateLimited' } },
      },
    },
    '/analytics/by-priority': {
      get: {
        tags: ['Analytics'],
        summary: 'Execution counts and pass rates by priority and by type',
        parameters: [
          { name: 'projectId', in: 'query', schema: { type: 'integer' } },
          { name: 'days', in: 'query', schema: { type: 'integer' } },
        ],
        responses: { 200: { description: '{ priorities, types }' } },
      },
    },
    '/analytics/by-tester': {
      get: {
        tags: ['Analytics'],
        summary: 'Assigned, completed and pass rate per tester',
        parameters: [
          { name: 'projectId', in: 'query', schema: { type: 'integer' } },
          { name: 'days', in: 'query', schema: { type: 'integer' } },
        ],
        responses: { 200: { description: 'Tester progress rows' } },
      },
    },
    '/analytics/defects': {
      get: {
        tags: ['Analytics'],
        summary: 'Defect counts by severity/status and density metrics',
        parameters: [
          { name: 'projectId', in: 'query', schema: { type: 'integer' } },
          { name: 'days', in: 'query', schema: { type: 'integer' } },
        ],
        responses: { 200: { description: 'Defect analytics' } },
      },
    },
  },
};

module.exports = swaggerJsdoc({ definition, apis: [] });
