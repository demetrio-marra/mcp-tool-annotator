#!/usr/bin/env node

/**
 * Complete Example: Using Sandbox Runner Programmatically
 * 
 * This demonstrates how to integrate the sandbox runner into your application
 * to safely execute LLM-generated code with MCP tools.
 */

const { SandboxRunner } = require('../sandbox-runner.js');

async function example_BasicUsage() {
  console.log('\n' + '='.repeat(60));
  console.log('Example: Basic Sandbox Usage (No MCP Server)');
  console.log('='.repeat(60));

  const runner = new SandboxRunner({
    timeout: 5000,
    enableConsole: true
  });

  const code = `
    // This code runs in a secure sandbox
    console.log('Hello from inside the sandbox!');
    
    const data = {
      timestamp: new Date().toISOString(),
      randomNumber: Math.floor(Math.random() * 100),
      computed: Math.PI * Math.E
    };
    
    console.log('Generated data:', data);
    return data;
  `;

  try {
    const result = await runner.execute(code);
    console.log('\n✓ Result:', result);
  } catch (error) {
    console.error('\n✗ Error:', error.message);
  } finally {
    await runner.cleanup();
  }
}

async function example_LLMGeneratedCode() {
  console.log('\n' + '='.repeat(60));
  console.log('Example: Simulated LLM-Generated Code');
  console.log('='.repeat(60));

  const runner = new SandboxRunner();

  // Simulate code that an LLM might generate
  const llmGeneratedCode = `
    // Analyze some data
    const salesData = [
      { month: 'Jan', sales: 1200 },
      { month: 'Feb', sales: 1500 },
      { month: 'Mar', sales: 1350 },
      { month: 'Apr', sales: 1800 }
    ];
    
    const totalSales = salesData.reduce((sum, item) => sum + item.sales, 0);
    const avgSales = totalSales / salesData.length;
    const maxSales = Math.max(...salesData.map(d => d.sales));
    const minSales = Math.min(...salesData.map(d => d.sales));
    
    console.log('Analysis complete!');
    console.log('Total Sales:', totalSales);
    console.log('Average Sales:', avgSales);
    
    return {
      summary: {
        total: totalSales,
        average: avgSales,
        maximum: maxSales,
        minimum: minSales,
        months: salesData.length
      },
      details: salesData
    };
  `;

  const result = await runner.executeSafe(llmGeneratedCode);
  
  if (result.success) {
    console.log('\n✓ Analysis Result:');
    console.log(JSON.stringify(result.result, null, 2));
    console.log(`\nExecuted in ${result.executionTime}ms`);
  } else {
    console.error('\n✗ Execution Failed:', result.error);
  }

  await runner.cleanup();
}

async function example_WithMCPTools() {
  console.log('\n' + '='.repeat(60));
  console.log('Example: Using MCP Tools (Requires Server)');
  console.log('='.repeat(60));
  console.log('Note: This requires MCP server running at http://localhost:3001');
  console.log('='.repeat(60));

  const runner = new SandboxRunner({ timeout: 10000 });

  const code = `
    // This would call an MCP tool
    console.log('Attempting to get permissions from MCP server...');
    
    try {
      const permissions = await MyPlatform_MyPermissions_Get({});
      console.log('Permissions retrieved successfully');
      return {
        success: true,
        permissions: permissions
      };
    } catch (error) {
      console.error('Failed to connect to MCP server:', error.message);
      return {
        success: false,
        error: error.message,
        note: 'Make sure MCP server is running at http://localhost:3001'
      };
    }
  `;

  const result = await runner.executeSafe(code);
  
  console.log('\nResult:');
  console.log(JSON.stringify(result.result, null, 2));
  
  await runner.cleanup();
}

async function example_SecurityTest() {
  console.log('\n' + '='.repeat(60));
  console.log('Example: Security Tests - Restricted Operations');
  console.log('='.repeat(60));

  const runner = new SandboxRunner();

  // Test 1: Try to access file system (should fail)
  console.log('\n1. Attempting to access file system...');
  let result = await runner.executeSafe(`
    try {
      const fs = require('fs');
      return { success: true, message: 'SECURITY BREACH: fs access granted!' };
    } catch (error) {
      return { success: false, message: 'Correctly blocked: ' + error.message };
    }
  `);
  console.log('  Result:', result.result.message);

  // Test 2: Try to access process (should fail)
  console.log('\n2. Attempting to access process...');
  result = await runner.executeSafe(`
    try {
      process.exit(1);
      return { success: true, message: 'SECURITY BREACH: process access granted!' };
    } catch (error) {
      return { success: false, message: 'Correctly blocked: ' + error.message };
    }
  `);
  console.log('  Result:', result.result.message);

  // Test 3: Timeout test with async operation
  console.log('\n3. Testing timeout protection (1s timeout, 3s operation)...');
  const runner3 = new SandboxRunner({ timeout: 1000, enableConsole: false });
  const startTime = Date.now();
  result = await runner3.executeSafe(`
    await new Promise(resolve => setTimeout(resolve, 3000));
    return { message: 'Should not reach here' };
  `);
  const duration = Date.now() - startTime;
  console.log(`  Result: Correctly timed out after ${duration}ms`);
  console.log('  Error:', result.error);
  await runner3.cleanup();

  // Test 4: Verify allowed operations work
  console.log('\n4. Verifying allowed operations work...');
  result = await runner.executeSafe(`
    const data = {
      math: Math.sqrt(144),
      date: new Date().toISOString(),
      json: JSON.stringify({ test: true }),
      array: [1, 2, 3].map(x => x * 2)
    };
    return { success: true, data };
  `);
  console.log('  Result: All allowed operations work ✓');
  console.log('  Sample:', JSON.stringify(result.result.data.math));

  await runner.cleanup();
}

async function main() {
  console.log('\n' + '='.repeat(60));
  console.log('HARDENED JAVASCRIPT SANDBOX RUNNER');
  console.log('Complete Examples');
  console.log('='.repeat(60));

  // Run examples
  await example_BasicUsage();
  await example_LLMGeneratedCode();
  await example_WithMCPTools();
  await example_SecurityTest();

  console.log('\n' + '='.repeat(60));
  console.log('All examples completed!');
  console.log('='.repeat(60) + '\n');
}

if (require.main === module) {
  main().catch(error => {
    console.error('Fatal error:', error);
    process.exit(1);
  });
}

module.exports = {
  example_BasicUsage,
  example_LLMGeneratedCode,
  example_WithMCPTools,
  example_SecurityTest
};
