#!/usr/bin/env node

/**
 * MCP Client Tool Annotator with Streamable HTTP Transport
 * Connects to an MCP server via HTTP, retrieves tools, and generates two files:
 * 1. TypeScript annotation file (.ts) for documentation
 * 2. JavaScript implementation file (.js) with real MCP tool calls
 */

const { Client } = require('@modelcontextprotocol/sdk/client/index.js');
const { StreamableHTTPClientTransport } = require('@modelcontextprotocol/sdk/client/streamableHttp.js');
const fs = require('fs').promises;
const path = require('path');

class MCPToolAnnotator {
  constructor() {
    this.client = null;
    this.serverUrl = null;
  }

  /**
   * Connect to MCP server via Streamable HTTP
   * @param {string} url - Server URL (e.g., http://localhost:3000/mcp)
   */
  async connect(url) {
    this.serverUrl = url;
    
    // Configure transport with custom options to bypass strict validation
    const transport = new StreamableHTTPClientTransport(new URL(url));

    this.client = new Client({
      name: 'mcp-tool-annotator',
      version: '1.0.0'
    }, {
      capabilities: {},
      // Disable strict validation if possible
      enforceStrictCapabilities: false
    });

    await this.client.connect(transport);
    console.log(`✓ Connected to MCP server at ${url}`);
  }

  /**
   * Get list of tools from the server
   * Uses direct HTTP call to bypass SDK schema validation issues
   */
  async getTools() {
    if (!this.client) {
      throw new Error('Client not connected');
    }

    try {
      // Try normal SDK method first
      const response = await this.client.listTools();
      console.log(`✓ Retrieved ${response.tools.length} tools`);
      
      // Sanitize tool schemas to remove problematic $ref references
      const sanitizedTools = response.tools.map(tool => this.sanitizeToolSchema(tool));
      
      return sanitizedTools;
    } catch (error) {
      // If SDK validation fails, fall back to direct HTTP request
      if (error.message && error.message.includes("can't resolve reference")) {
        console.warn('⚠ SDK schema validation failed, using direct HTTP request...');
        return await this.getToolsDirectly();
      }
      throw error;
    }
  }

  /**
   * Get tools via raw MCP request (bypasses SDK validation completely)
   */
  async getToolsDirectly() {
    try {
      // Create a minimal request using the same transport as the client
      const StreamableHTTPClientTransport = require('@modelcontextprotocol/sdk/client/streamableHttp.js').StreamableHTTPClientTransport;
      const tempTransport = new StreamableHTTPClientTransport(new URL(this.serverUrl));
      
      // Send raw JSON-RPC request
      await tempTransport.start();
      
      const request = {
        jsonrpc: '2.0',
        id: Date.now(),
        method: 'tools/list',
        params: {}
      };
      
      // Send and wait for response
      const responsePromise = new Promise((resolve, reject) => {
        const timeout = setTimeout(() => reject(new Error('Request timeout')), 10000);
        
        tempTransport.onmessage = (message) => {
          clearTimeout(timeout);
          if (message.id === request.id) {
            resolve(message);
          }
        };
        
        tempTransport.onerror = (error) => {
          clearTimeout(timeout);
          reject(error);
        };
      });
      
      await tempTransport.send(request);
      const response = await responsePromise;
      await tempTransport.close();
      
      if (response.error) {
        throw new Error(`MCP Error: ${response.error.message}`);
      }
      
      const tools = response.result?.tools || [];
      console.log(`✓ Retrieved ${tools.length} tools (raw transport)`);
      
      // Sanitize tool schemas
      return tools.map(tool => this.sanitizeToolSchema(tool));
      
    } catch (error) {
      throw new Error(`Raw transport request failed: ${error.message}`);
    }
  }

  /**
   * Sanitize tool schema by removing or fixing problematic $ref references
   */
  sanitizeToolSchema(tool) {
    try {
      // Deep clone to avoid modifying original
      const sanitized = JSON.parse(JSON.stringify(tool));
      
      // Recursively remove $ref properties that cause issues
      this.removeProblematicRefs(sanitized.inputSchema);
      this.removeProblematicRefs(sanitized.outputSchema);
      
      return sanitized;
    } catch (e) {
      console.warn(`Warning: Could not sanitize schema for tool ${tool.name}:`, e.message);
      return tool;
    }
  }

  /**
   * Recursively remove $ref properties from schemas
   */
  removeProblematicRefs(obj) {
    if (!obj || typeof obj !== 'object') return;
    
    // If this object has a $ref, remove it and replace with 'any' type
    if (obj.$ref) {
      delete obj.$ref;
      // Set a permissive type
      if (!obj.type) {
        obj.type = 'object';
      }
    }
    
    // Recursively process nested objects
    for (const key in obj) {
      if (typeof obj[key] === 'object') {
        this.removeProblematicRefs(obj[key]);
      }
    }
  }

  /**
   * Generate JSON schema string for a parameter
   */
  formatSchema(schema, indent = 2) {
    return JSON.stringify(schema, null, indent)
      .split('\n')
      .map((line, i) => i === 0 ? line : ' '.repeat(indent) + line)
      .join('\n');
  }

  /**
   * Generate tool annotation comment
   */
  generateToolAnnotation(tool) {
    const interfaceName = this.toInterfaceName(tool.name);
    const lines = [
      '/**',
      ` * @tool ${tool.name}`,
      ` * @description ${tool.description || 'No description provided'}`
    ];

    if (tool.inputSchema) {
      lines.push(` * @inputSchema ${interfaceName}Params`);
    }

    if (tool.outputSchema) {
      lines.push(` * @outputSchema MCPToolResponse<${interfaceName}Result>`);
    }

    lines.push(' * @errorSchema MCPToolError');

    lines.push(' */');
    return lines.join('\n');
  }

  /**
   * Convert tool name to TypeScript interface name
   */
  toInterfaceName(toolName) {
    return toolName
      .split(/[^a-zA-Z0-9]+/)
      .map(part => part.charAt(0).toUpperCase() + part.slice(1))
      .join('');
  }

  /**
   * Convert tool name to function name
   */
  toFunctionName(toolName) {
    return toolName.replace(/[^a-zA-Z0-9_]/g, '_');
  }

  /**
   * Convert JSON Schema type to TypeScript type
   */
  jsonSchemaToTsType(schema, indent = 0) {
    if (!schema.type) return 'any';
    
    // Handle union types (e.g., ["string", "null"])
    if (Array.isArray(schema.type)) {
      const types = schema.type.map(t => {
        if (t === 'null') return 'null';
        return this.jsonSchemaToTsType({ ...schema, type: t }, indent);
      });
      return types.join(' | ');
    }
    
    switch (schema.type) {
      case 'string':
        return schema.enum ? schema.enum.map(v => `'${v}'`).join(' | ') : 'string';
      case 'number':
      case 'integer':
        return 'number';
      case 'boolean':
        return 'boolean';
      case 'array':
        return schema.items ? `${this.jsonSchemaToTsType(schema.items, indent)}[]` : 'any[]';
      case 'object':
        // Generate inline object type if properties are defined
        if (schema.properties && Object.keys(schema.properties).length > 0) {
          return this.generateInlineObjectType(schema, indent);
        }
        return 'Record<string, any>';
      case 'null':
        return 'null';
      default:
        return 'any';
    }
  }

  /**
   * Generate inline TypeScript object type from JSON Schema
   */
  generateInlineObjectType(schema, indent = 0) {
    if (!schema.properties) return 'Record<string, any>';
    
    const properties = schema.properties;
    const required = schema.required || [];
    const indentStr = '  '.repeat(indent + 1);
    const closeIndentStr = '  '.repeat(indent);
    
    const fields = Object.entries(properties).map(([key, value]) => {
      const isRequired = required.includes(key);
      const optional = isRequired ? '' : '?';
      const type = this.jsonSchemaToTsType(value, indent + 1);
      const description = value.description ? `${indentStr}/** ${value.description} */\n` : '';
      return `${description}${indentStr}${key}${optional}: ${type};`;
    });

    return `{\n${fields.join('\n')}\n${closeIndentStr}}`;
  }

  /**
   * Generate TypeScript interface for tool parameters
   */
  generateToolInterface(tool) {
    if (!tool.inputSchema || !tool.inputSchema.properties) {
      return `interface ${this.toInterfaceName(tool.name)}Params {\n  [key: string]: any;\n}`;
    }

    const properties = tool.inputSchema.properties;
    const required = tool.inputSchema.required || [];
    
    const fields = Object.entries(properties).map(([key, value]) => {
      const isRequired = required.includes(key);
      const optional = isRequired ? '' : '?';
      const type = this.jsonSchemaToTsType(value);
      const description = value.description ? `  /** ${value.description} */\n` : '';
      return `${description}  ${key}${optional}: ${type};`;
    });

    return `interface ${this.toInterfaceName(tool.name)}Params {\n${fields.join('\n')}\n}`;
  }

  /**
   * Generate TypeScript interface for tool output/result
   */
  generateToolOutputInterface(tool) {
    if (!tool.outputSchema || !tool.outputSchema.properties) {
      return `interface ${this.toInterfaceName(tool.name)}Result {\n  [key: string]: any;\n}`;
    }

    const properties = tool.outputSchema.properties;
    const required = tool.outputSchema.required || [];
    
    const fields = Object.entries(properties).map(([key, value]) => {
      const isRequired = required.includes(key);
      const optional = isRequired ? '' : '?';
      const type = this.jsonSchemaToTsType(value);
      const description = value.description ? `  /** ${value.description} */\n` : '';
      return `${description}  ${key}${optional}: ${type};`;
    });

    return `interface ${this.toInterfaceName(tool.name)}Result {\n${fields.join('\n')}\n}`;
  }

  /**
   * Generate the TypeScript annotation file content (documentation only)
   */
  generateAnnotationFile(tools, serverUrl) {
    const header = `/**
 * MCP Tools Annotation File (TypeScript)
 * Generated: ${new Date().toISOString()}
 * Server: ${serverUrl}
 * 
 * This file contains TypeScript type definitions for MCP Code Mode.
 * Use this for documentation and IDE intellisense.
 * For actual implementation, see the corresponding -impl.js file.
 */

/**
 * MCP Tool Error Response
 * Returned when a tool call fails
 */
interface MCPToolError {
  isError: true;
  error: string;
}

/**
 * MCP Tool Success Response
 * Returns the deserialized structured content from the MCP response
 */
type MCPToolSuccess<T> = T;

/**
 * Combined response type for MCP tool calls
 */
type MCPToolResponse<T> = MCPToolSuccess<T> | MCPToolError;

`;

    // Generate both input and output interfaces
    const inputInterfaces = tools.map(tool => this.generateToolInterface(tool)).join('\n\n');
    const outputInterfaces = tools.map(tool => this.generateToolOutputInterface(tool)).join('\n\n');
    const interfaces = inputInterfaces + '\n\n' + outputInterfaces;

    const toolAnnotations = tools.map(tool => {
      const annotation = this.generateToolAnnotation(tool);
      const functionName = this.toFunctionName(tool.name);
      const interfaceName = this.toInterfaceName(tool.name);
      const returnType = `Promise<MCPToolResponse<${interfaceName}Result>>`;
      
      return `${annotation}
declare function ${functionName}(params: ${interfaceName}Params): ${returnType};
`;
    }).join('\n');

    const exports = `
// Export all tool function declarations
export {
${tools.map(t => `  ${this.toFunctionName(t.name)}`).join(',\n')}
};
`;

    return header + interfaces + '\n\n' + toolAnnotations + exports;
  }

  /**
   * Generate the JavaScript implementation file content (real MCP calls)
   */
  generateImplementationFile(tools, serverUrl) {
    const header = `/**
 * MCP Tools Implementation File (JavaScript)
 * Generated: ${new Date().toISOString()}
 * Server: ${serverUrl}
 * 
 * This file contains real implementations that call MCP tools via Streamable HTTP.
 * Import and use these functions to interact with the MCP server.
 */

const { Client } = require('@modelcontextprotocol/sdk/client/index.js');
const { StreamableHTTPClientTransport } = require('@modelcontextprotocol/sdk/client/streamableHttp.js');

/**
 * MCP Client Manager
 * Handles connection and tool execution
 */
class MCPClient {
  constructor(serverUrl, agentId = null) {
    this.serverUrl = serverUrl;
    this.agentId = agentId;
    this.client = null;
    this.connected = false;
  }

  /**
   * Set the agent ID for MCP requests
   * @param {string} agentId - The agent ID to use in x-agent-id header
   */
  setAgentId(agentId) {
    this.agentId = agentId;
    // Force reconnection with new agent ID
    this.connected = false;
  }

  /**
   * Connect to the MCP server
   */
  async connect() {
    if (this.connected) return;

    const options = {};
    if (this.agentId) {
      options.requestInit = {
        headers: {
          'x-agent-id': this.agentId
        }
      };
    }

    const transport = new StreamableHTTPClientTransport(
      new URL(this.serverUrl),
      options
    );
    
    this.client = new Client({
      name: 'mcp-tool-client',
      version: '1.0.0'
    }, {
      capabilities: {}
    });

    await this.client.connect(transport);
    this.connected = true;
  }

  /**
   * Ensure connection before executing tools
   */
  async ensureConnected() {
    if (!this.connected) {
      await this.connect();
    }
  }

  /**
   * Call a tool on the MCP server
   * @param {string} toolName - Name of the tool to call
   * @param {Object} params - Parameters for the tool
   * @returns {Promise<Object>} Structured content from MCP response or error object
   */
  async callTool(toolName, params = {}) {
    await this.ensureConnected();
    
    if (!this.client) {
      throw new Error('Client not initialized');
    }

    const response = await this.client.callTool({
      name: toolName,
      arguments: params
    });

    // Check if the response indicates an error
    if (response.isError) {
      // Extract error message from content
      const errorMessage = response.content && response.content[0] 
        ? response.content[0].text 
        : 'Unknown error occurred';
      
      return {
        isError: true,
        error: errorMessage
      };
    }

    // Return the deserialized structured content
    return response.structuredContent || response.content;
  }

  /**
   * Close the connection
   */
  async close() {
    if (this.client && this.connected) {
      await this.client.close();
      this.connected = false;
    }
  }
}

// Create singleton instance
// You can set agent ID later using: mcpClient.setAgentId('your-agent-id')
const mcpClient = new MCPClient('${serverUrl}');

`;

    const toolImplementations = tools.map(tool => {
      const annotation = this.generateToolAnnotation(tool);
      const functionName = this.toFunctionName(tool.name);

      return `${annotation}
async function ${functionName}(params = {}) {
  try {
    return await mcpClient.callTool('${tool.name}', params);
  } catch (error) {
    console.error('Error calling tool ${tool.name}:', error.message);
    return {
      isError: true,
      error: error.message
    };
  }
}
`;
    }).join('\n');

    const exports = `
// Export the client and all tool functions
module.exports = {
  mcpClient,
${tools.map(t => `  ${this.toFunctionName(t.name)}`).join(',\n')}
};

/**
 * Usage Example:
 * 
 * const tools = require('./mcp-tools-impl.js');
 * 
 * // Example 1: Basic usage with error handling
 * async function example1() {
 *   const result = await tools.MyCompany_CompanyInfo_GetAllProductNames({});
 *   
 *   if (result.isError) {
 *     console.error('Tool error:', result.error);
 *     return;
 *   }
 *   
 *   // result is the deserialized structured content
 *   console.log('Product names:', result.result);
 * }
 * 
 * // Example 2: Complete error handling pattern
 * async function example2() {
 *   try {
 *     const result = await tools.MyPlatform_ProvisioningInfo_GetById({ id: '123e4567-e89b-12d3-a456-426614174000' });
 *     
 *     if (result.isError) {
 *       console.error('Tool failed:', result.error);
 *       return null;
 *     }
 *     
 *     // Access the structured data directly
 *     console.log('Request Register:', result.requestRegister);
 *     console.log('GSA Contract:', result.gsaContract);
 *     return result;
 *   } finally {
 *     await tools.mcpClient.close();
 *   }
 * }
 * 
 * // Example 3: Multiple tool calls with error handling
 * async function example3() {
 *   const results = [];
 *   const products = ['Product1', 'Product2'];
 *   
 *   for (const product of products) {
 *     const result = await tools.MyPlatform_Statistics_Get({
 *       queryDateFrom: '2025-01-01',
 *       queryDateTo: '2025-12-31',
 *       product: product,
 *       dataPartitioning: 'Month'
 *     });
 *     
 *     if (result.isError) {
 *       console.warn('Skipping failed product:', product, result.error);
 *       continue;
 *     }
 *     
 *     results.push(result.result);
 *   }
 *   
 *   return results;
 * }
 */
`;

    return header + toolImplementations + exports;
  }

  /**
   * Save the generated files
   */
  async saveFiles(tools, basePath) {
    // Generate TypeScript annotation file
    const annotationContent = this.generateAnnotationFile(tools, this.serverUrl);
    const annotationPath = basePath.replace(/\.(js|ts)$/, '') + '-annotations.ts';
    await fs.writeFile(annotationPath, annotationContent, 'utf-8');
    console.log(`✓ Saved TypeScript annotations to ${annotationPath}`);

    // Generate JavaScript implementation file
    const implContent = this.generateImplementationFile(tools, this.serverUrl);
    const implPath = basePath.replace(/\.(js|ts)$/, '') + '-impl.js';
    await fs.writeFile(implPath, implContent, 'utf-8');
    console.log(`✓ Saved JavaScript implementation to ${implPath}`);

    return { annotationPath, implPath };
  }

  /**
   * Close the connection
   */
  async close() {
    if (this.client) {
      await this.client.close();
      console.log('✓ Connection closed');
    }
  }
}

/**
 * Main execution function
 */
async function main() {
  const args = process.argv.slice(2);
  
  if (args.length < 2) {
    console.error(`
Usage: node mcp-tool-annotator.js <server-url> <output-file>

Example:
  node mcp-tool-annotator.js "http://localhost:3000/mcp" "./mcp-tools"
  node mcp-tool-annotator.js "https://mcp.example.com/mcp" "./tools"

This will generate two files:
  - <output-file>-annotations.ts : TypeScript type definitions
  - <output-file>-impl.js        : JavaScript implementation with MCP calls

Note: Using Streamable HTTP transport protocol
    `);
    process.exit(1);
  }

  const [serverUrl, outputFile] = args;
  const annotator = new MCPToolAnnotator();

  try {
    // Connect to server
    await annotator.connect(serverUrl);

    // Get tools
    const tools = await annotator.getTools();

    // Generate and save both files
    const { annotationPath, implPath } = await annotator.saveFiles(tools, outputFile);

    console.log('\n✓ Successfully generated MCP tools files!');
    console.log(`\nTools included (${tools.length}):`);
    tools.forEach(t => console.log(`  - ${t.name}: ${t.description || 'No description'}`));
    console.log(`\nFiles created:`);
    console.log(`  1. ${annotationPath} (TypeScript definitions)`);
    console.log(`  2. ${implPath} (JavaScript implementation)`);

  } catch (error) {
    console.error('Error:', error.message);
    console.error(error.stack);
    process.exit(1);
  } finally {
    await annotator.close();
  }
}

// Run if executed directly
if (require.main === module) {
  main().catch(console.error);
}

module.exports = { MCPToolAnnotator };