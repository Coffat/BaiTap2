import '../config/loadEnv.js';
import express from 'express';
import fs from 'fs';
import v1Router from '../routes/index.js';

const app = express();
app.use('/api/v1', v1Router);

interface RouteInfo {
  method: string;
  path: string;
}

const routes: RouteInfo[] = [];

function cleanRegexpSource(source: string): string {
  let path = source
    .replace(/^\^/, '')                // remove starting ^
    .replace(/\\\/\?\(\?\=\\\/\|\$\)\$/, '') // remove trailing \/?(?=\/|$)
    .replace(/\?\(\?\=\\\/\|\$\)\//, '')
    .replace(/\?\(\?\=\\\/\|\$\)/, '')
    .replace(/\\\//g, '/')             // replace \/ with /
    .replace(/\/\?\(\?\=\\\/\|\$\)/, '')
    .replace(/\/\?$/, '')              // remove trailing /?
    .replace(/\(\?\:\\\/\|\$\)/, '');
  
  if (!path.startsWith('/')) {
    path = '/' + path;
  }
  return path;
}

function traverse(stack: any[], prefix = '') {
  for (const layer of stack) {
    if (layer.route) {
      const path = (prefix + layer.route.path).replace(/\/+/g, '/');
      const methods = Object.keys(layer.route.methods);
      for (const method of methods) {
        routes.push({
          method: method.toUpperCase(),
          path: path,
        });
      }
    } else if (layer.name === 'router' && layer.handle && layer.handle.stack) {
      let routerPath = '';
      if (layer.regexp && layer.regexp.source) {
        routerPath = cleanRegexpSource(layer.regexp.source);
      }
      
      let newPrefix = prefix;
      if (routerPath !== '/' && routerPath !== '/^') {
        newPrefix = (prefix + routerPath).replace(/\/+/g, '/');
      }
      
      traverse(layer.handle.stack, newPrefix);
    }
  }
}

if (app._router && app._router.stack) {
  traverse(app._router.stack);
}

// Format as Postman Collection 2.1.0
const collection = {
  info: {
    name: "UTE SHOP API Collection",
    description: "Tập hợp các API cho dự án UTE_SHOP được xuất tự động với cấu hình Bearer Token xác thực tự động.",
    schema: "https://schema.getpostman.com/json/collection/v2.1.0/collection.json"
  },
  auth: {
    type: "bearer",
    bearer: [
      {
        key: "token",
        value: "{{accessToken}}",
        type: "string"
      }
    ]
  },
  item: [] as any[]
};

const groups: { [key: string]: RouteInfo[] } = {};

for (const route of routes) {
  let groupName = "General";
  const parts = route.path.split('/').filter(Boolean);
  if (parts.length > 2) {
    const mainModule = parts[2];
    groupName = mainModule.charAt(0).toUpperCase() + mainModule.slice(1);
    
    if (mainModule === 'admin' && parts.length > 3) {
      const subModule = parts[3];
      groupName = `Admin - ${subModule.charAt(0).toUpperCase() + subModule.slice(1)}`;
    }
    if (mainModule === 'staff' && parts.length > 3) {
      const subModule = parts[3];
      groupName = `Staff - ${subModule.charAt(0).toUpperCase() + subModule.slice(1)}`;
    }
  }
  
  if (!groups[groupName]) {
    groups[groupName] = [];
  }
  groups[groupName].push(route);
}

// Build Postman Items
for (const [groupName, groupRoutes] of Object.entries(groups)) {
  const folder = {
    name: groupName,
    item: groupRoutes.map(r => {
      const pathParts = r.path.split('/').filter(Boolean);
      
      const urlPath = pathParts.map(p => {
        if (p.startsWith(':')) {
          return `:${p.slice(1)}`;
        }
        return p;
      });

      const variables = pathParts
        .filter(p => p.startsWith(':'))
        .map(p => ({
          key: p.slice(1),
          value: "",
          description: `ID parameter for ${p.slice(1)}`
        }));

      const headers = [
        {
          key: "Content-Type",
          value: "application/json"
        }
      ];

      const hasBody = ["POST", "PUT", "PATCH"].includes(r.method);
      const body = hasBody ? {
        mode: "raw",
        raw: "{\n  \n}",
        options: {
          raw: {
            language: "json"
          }
        }
      } : undefined;

      // Add a test script for Auth requests to automatically extract token
      let events: any[] = [];
      const isLoginOrAuth = r.path.includes('/auth/login') || r.path.includes('/auth/register') || r.path.includes('/auth/refresh') || r.path.includes('/auth/social-exchange');
      
      if (isLoginOrAuth && r.method === "POST") {
        events = [
          {
            listen: "test",
            script: {
              exec: [
                "try {",
                "    var jsonData = pm.response.json();",
                "    var token = null;",
                "    if (jsonData.accessToken) {",
                "        token = jsonData.accessToken;",
                "    } else if (jsonData.data && jsonData.data.accessToken) {",
                "        token = jsonData.data.accessToken;",
                "    } else if (jsonData.token) {",
                "        token = jsonData.token;",
                "    } else if (jsonData.data && jsonData.data.token) {",
                "        token = jsonData.data.token;",
                "    }",
                "    ",
                "    if (token) {",
                "        pm.collectionVariables.set(\"accessToken\", token);",
                "        console.log(\"Saved accessToken to Collection variables: \" + token);",
                "    }",
                "} catch (e) {",
                "    console.error(\"Failed to extract token:\", e);",
                "}"
              ],
              type: "text/javascript"
            }
          }
        ];
      }

      return {
        name: `${r.method} ${r.path}`,
        event: events.length > 0 ? events : undefined,
        request: {
          method: r.method,
          header: headers,
          body: body,
          url: {
            raw: `{{baseUrl}}${r.path}`,
            host: ["{{baseUrl}}"],
            path: urlPath,
            variable: variables.length > 0 ? variables : undefined
          },
          description: `API endpoint for ${r.method} ${r.path}`
        },
        response: []
      };
    })
  };
  
  collection.item.push(folder);
}

// Add baseURL and empty accessToken variable to collection variables
(collection as any).variable = [
  {
    key: "baseUrl",
    value: "http://localhost:3000",
    type: "string"
  },
  {
    key: "accessToken",
    value: "",
    type: "string"
  }
];

fs.writeFileSync('../postman_collection.json', JSON.stringify(collection, null, 2));
console.log('Generated Postman collection with Auth Config to UTE_SHOP/postman_collection.json');
console.log(`Total APIs: ${routes.length}`);
process.exit(0); // Explicitly exit to avoid hanging open database/redis connections!
