//Requirement;
import swaggerJsdoc from 'swagger-jsdoc';
import { API_Gateway_Url, Live_API_Gateway_Url } from './indexRoute'


const options = {
  definition: {
    openapi: '3.0.0',
    info: {
      title: 'vehicle delivery management system',
      description: 'This vehicle delivery management system is one of the part in RSA - CRM application',
      version: '1.0.0',
      termsOfServices: 'https://google.com'
    },
    extensions: {
      'x-organization': "UITOUX"
    },
    servers: [
      {
        url: API_Gateway_Url,
        description: "Localhost server"
      },
      {
        url: Live_API_Gateway_Url,
        description: 'Live Server'
      }
    ],
    security: [
      {
        ApiKeyAuth: []
      }
    ],
    component: {
      SecuritySchemes: {
        ApiKeyAuth: {
          type: 'apiKey',
          in: 'header',
          name: 'Authorization'
        }
      }
    },
    paths: {
      [`${API_Gateway_Url}`]: {
        tag: ['API GateWay Test'],
        summary: 'Check the API gatWay is working or not',
        description: "Check the API gatWay is working or not",
        responses: {
          "200": {
            description: 'API GateWay is successfully working',
            content: {
              'application/json': {
                example: {
                  status: true,
                  message: 'Welcome to the API Gateway Service!'
                }
              }
            }
          }
        }
      }
    }
  },
  apis: ['./src/routes/*.ts'],
};



export const swaggerSpec = swaggerJsdoc(options);

