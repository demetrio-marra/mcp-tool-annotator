# MCP Tool Annotator with Hardened JavaScript Sandbox

A tool that generates TypeScript annotations and JavaScript implementations from MCP (Model Context Protocol) servers, plus a secure sandbox environment for executing LLM-generated code with access to those MCP tools.

## Features

### 🛠️ MCP Tool Annotator
- **Auto-generate TypeScript definitions** from MCP server tools
- **Create JavaScript implementations** with real MCP calls
- **Full type safety** with input/output schemas
- **Support for Streamable HTTP transport**

### 🔒 Secure Sandbox Runner
- **Hardened JavaScript (SES)** to prevent malicious code execution
- **MCP Tools Integration** - Full access to all MCP tools within the sandbox
- **Timeout Protection** - Configurable execution timeout for async operations
- **Comprehensive Error Handling** - Safe execution modes

## Installation

```bash
npm install
```

## Quick Start

### 1. Generate MCP Tool Annotations

Connect to your MCP server and generate TypeScript/JavaScript files:

```bash
node mcp_tool_annotator.js "http://localhost:3001/mcp" "./mcp-tools"
```

This creates:
- `mcp-tools-annotations.ts` - TypeScript type definitions with full schema
- `mcp-tools-impl.js` - JavaScript implementation with MCP client

### 2. Filter Specific Tools (Optional)

If you only need specific tools, you can filter the annotations:

```bash
node filter-tools.js "MyCompany_CompanyInfo_GetAllProductNames,MyPlatform_Statistics_Get"
```

This creates `filtered-tools.ts` with only the specified tools and their required interfaces.

**Advanced filtering:**

```bash
# Custom input/output files
node filter-tools.js "tool1,tool2,tool3" ./mcp-tools-annotations.ts ./my-subset.ts

# Single tool
node filter-tools.js "MyPlatform_Chart_GenerateChart" ./mcp-tools-annotations.ts ./chart-only.ts
```

**Example output:**

```typescript
// mcp-tools-annotations.ts
interface MyPlatformStatisticsGetParams {
  queryDateFrom: string;
  queryDateTo: string;
  product: string;
  dataPartitioning: string;
  // ...
}

interface MyPlatformStatisticsGetResult {
  result: {
    resultDateFrom?: string;
    resultDateTo?: string;
    provisioningPhase?: string;
    ok?: number | null;
    ko?: number | null;
    total?: number | null;
  }[];
}

declare function MyPlatform_Statistics_Get(
  params: MyPlatformStatisticsGetParams
): Promise<MyPlatformStatisticsGetResult>;
```

**Usage of generated implementation:**

```javascript
const tools = require('./mcp-tools-impl.js');

async function main() {
  try {
    // Tools automatically connect on first use
    const result = await tools.MyPlatform_Statistics_Get({
      queryDateFrom: "2025-11-01",
      queryDateTo: "2025-11-30",
      product: "DomainRegistration",
      dataPartitioning: "Day"
    });
    
    console.log('Statistics:', result);
  } finally {
    // Close connection when done
    await tools.mcpClient.close();
  }
}

main().catch(console.error);
```

### 2. Execute LLM Code in Secure Sandbox

Use the sandbox runner to safely execute LLM-generated code with MCP tools:

```bash
# Execute code directly
node sandbox-runner.js "return await MyPlatform_MyPermissions_Get({});"

# Execute from file
node sandbox-runner.js --file script.js

# JSON output mode
node sandbox-runner.js --json "return { result: 42 };"
```

**Programmatic usage:**

```javascript
const { SandboxRunner } = require('./sandbox-runner.js');

async function runLLMCode(codeString) {
  const runner = new SandboxRunner({
    timeout: 30000,      // 30 seconds timeout
    enableConsole: true  // Allow console.log in sandbox
  });

  try {
    const result = await runner.execute(codeString);
    console.log('Result:', result);
  } catch (error) {
    console.error('Error:', error.message);
  } finally {
    await runner.cleanup();
  }
}

// Execute LLM-generated code safely
await runLLMCode(`
  const stats = await MyPlatform_Statistics_Get({
    queryDateFrom: "2025-11-01",
    queryDateTo: "2025-11-30",
    product: "DomainRegistration",
    dataPartitioning: "Day"
  });
  
  // Process and return results
  return {
    totalRecords: stats.result.length,
    summary: stats
  };
`);
```

## Configuration Options

### MCP Tool Annotator

```bash
node mcp_tool_annotator.js <server-url> <output-file-base>

# Arguments:
#   server-url        - MCP server URL (e.g., http://localhost:3001/mcp)
#   output-file-base  - Base path for output files (e.g., ./mcp-tools)
#
# Generates:
#   <output-file-base>-annotations.ts  - TypeScript definitions
#   <output-file-base>-impl.js         - JavaScript implementation
```

### Sandbox Runner

```javascript
const runner = new SandboxRunner({
  timeout: 30000,        // Execution timeout in ms (default: 30000)
  enableConsole: true    // Allow console.log (default: true)
});
```

## Examples

Run the examples:

```bash
# Complete examples with security tests
node test/complete-example.js

# Multiple sandbox usage examples
node test/sandbox-examples.js

# Timeout functionality tests
node test/test-timeout.js
```

## Available MCP Tools

All tools from `mcp-tools-impl.js` are available in the sandbox:

- `MyPlatform_Statistics_GetRates(params)` - Get provisioning statistics rates
- `MyCompany_CompanyInfo_GetAllProductNames(params)` - Get all product names
- `MyPlatform_ProvisioningInfo(params)` - Get provisioning information
- `MyPlatform_Chart_GenerateChart(params)` - Generate charts (bar/line/pie)
- `MyPlatform_ProvisioningInfo_GetById(params)` - Get provisioning info by ID
- `MyPlatform_Statistics_Get(params)` - Get provisioning statistics
- `MyPlatform_MyPermissions_Get(params)` - Get current user permissions
- `MyCompany_CompanyInfo_GetProductsHierarchy(params)` - Get product hierarchy
- `MyCompany_CompanyInfo_FindProductHierarchy(params)` - Find product's company/family
- `MyPlatform_Statistics_GetAverageDuration(params)` - Get average duration stats

## Example Code Snippets

### Simple Tool Call

```javascript
const code = `
  const result = await MyCompany_CompanyInfo_GetAllProductNames({});
  return result;
`;
```

### Data Processing

```javascript
const code = `
  const params = {
    queryDateFrom: "2025-10-01",
    queryDateTo: "2025-10-31",
    product: "SSLCertificate",
    dataPartitioning: "Week"
  };
  
  const stats = await MyPlatform_Statistics_GetRates(params);
  
  // Process and analyze data
  const avgSuccess = stats.result.reduce((sum, item) => 
    sum + (item.percentangeOfSuccess || 0), 0) / stats.result.length;
  
  return {
    averageSuccessRate: avgSuccess.toFixed(2) + '%',
    totalPeriods: stats.result.length
  };
`;
```

### Generate Chart

```javascript
const code = `
  const chartData = [
    { label: "Jan", value: 150 },
    { label: "Feb", value: 230 },
    { label: "Mar", value: 180 }
  ];
  
  return await MyPlatform_Chart_GenerateChart({
    chartType: "bar",
    title: "Monthly Sales",
    xLabel: "Month",
    yLabel: "Sales",
    dataJson: JSON.stringify(chartData)
  });
`;
```

## Project Structure

```
mcp-tool-annotator/
├── mcp_tool_annotator.js       # Main annotator tool
├── sandbox-runner.js           # Secure sandbox implementation
├── mcp-tools-annotations.ts    # Generated TypeScript definitions
├── mcp-tools-impl.js          # Generated MCP implementations
├── test/
│   ├── complete-example.js    # Comprehensive demo
│   ├── sandbox-examples.js    # Usage examples
│   ├── test-timeout.js        # Timeout tests
│   └── test-code.js          # Sample test code
├── package.json
├── README.md                  # This file
├── SANDBOX-USAGE.md          # Detailed sandbox documentation
└── TIMEOUT-NOTES.md          # Timeout implementation details
```

## Testing

Run the test examples to verify functionality:

```bash
# Complete examples with all features
node test/complete-example.js

# Multiple sandbox usage examples
node test/sandbox-examples.js

# Timeout functionality tests
node test/test-timeout.js
```

## Security Features

### Hardened JavaScript (SES)

The sandbox uses [Hardened JavaScript](https://hardenedjs.org/) which provides:

- **Frozen Intrinsics**: Prevents modification of built-in objects
- **Isolated Compartments**: Each execution runs in isolated environment
- **Limited Globals**: Only explicitly provided globals are available
- **No File System Access**: Cannot access Node.js fs module
- **No Network Access**: Cannot make arbitrary HTTP requests
- **No Process Access**: Cannot access process.exit, child_process, etc.

### Available Globals in Sandbox

Only these globals are available:

- `console` (if enabled)
- All MCP tool functions
- `JSON`, `Math`, `Date`, `Promise`
- `setTimeout`, `clearTimeout`

### Restrictions

The following are **NOT** available in sandbox:

- `require()` / `import`
- `process`
- `Buffer`
- `__dirname`, `__filename`
- File system operations
- Network operations (except via MCP tools)
- Child processes

## Configuration Options

```javascript
const runner = new SandboxRunner({
  timeout: 30000,        // Execution timeout in ms (default: 30000)
  enableConsole: true    // Allow console.log (default: true)
});
```

## Generating MCP Tool Annotations

To regenerate TypeScript annotations and JavaScript implementations:

```bash
node mcp_tool_annotator.js "http://localhost:3001" "./mcp-tools"
```

This generates:
- `mcp-tools-annotations.ts` - TypeScript type definitions
- `mcp-tools-impl.js` - JavaScript implementations

## Error Handling

The sandbox provides comprehensive error handling:

```javascript
// Throws on error
try {
  const result = await runner.execute(code);
} catch (error) {
  console.error('Execution failed:', error.message);
}

// Returns error info
const result = await runner.executeSafe(code);
if (!result.success) {
  console.error('Error:', result.error);
  console.error('Stack:', result.errorStack);
  console.log('Execution time:', result.executionTime);
}
```

## Timeout Handling

Code execution is automatically terminated after the configured timeout:

```javascript
const runner = new SandboxRunner({ timeout: 5000 }); // 5 seconds

const result = await runner.executeSafe(`
  // This will timeout
  while(true) {}
`);

// result.error === "Execution timeout after 5000ms"
```

## License

MIT

## Contributing

Contributions welcome! Please ensure all code follows security best practices.
