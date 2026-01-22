/**
 * Example Usage of SandboxRunner
 * 
 * This file demonstrates how to use the SandboxRunner programmatically
 * to execute LLM-generated code safely with MCP tools.
 */

const { SandboxRunner } = require('../sandbox-runner.js');

async function example1_SimpleToolCall() {
  console.log('\n=== Example 1: Simple Tool Call ===');
  
  const runner = new SandboxRunner();
  
  const code = `
    // Get all product names
    const result = await MyCompany_CompanyInfo_GetAllProductNames({});
    console.log('Retrieved product names:', result);
    return result;
  `;

  try {
    const result = await runner.execute(code);
    console.log('Success:', result);
  } catch (error) {
    console.error('Error:', error.message);
  } finally {
    await runner.cleanup();
  }
}

async function example2_ComplexQuery() {
  console.log('\n=== Example 2: Complex Query with Date Range ===');
  
  const runner = new SandboxRunner();
  
  const code = `
    // Get statistics for a specific product
    const params = {
      queryDateFrom: "2025-11-01",
      queryDateTo: "2025-11-30",
      product: "DomainRegistration",
      dataPartitioning: "Day"
    };
    
    const stats = await MyPlatform_Statistics_Get(params);
    console.log('Statistics retrieved:', stats);
    
    // Return processed data
    return {
      totalRecords: stats.result?.length || 0,
      data: stats
    };
  `;

  try {
    const result = await runner.execute(code);
    console.log('Success:', result);
  } catch (error) {
    console.error('Error:', error.message);
  } finally {
    await runner.cleanup();
  }
}

async function example3_SafeExecution() {
  console.log('\n=== Example 3: Safe Execution with Error Handling ===');
  
  const runner = new SandboxRunner({ timeout: 10000 });
  
  const code = `
    // Get permissions
    const permissions = await MyPlatform_MyPermissions_Get({});
    
    // Get product hierarchy
    const hierarchy = await MyCompany_CompanyInfo_GetProductsHierarchy({
      company: "MyCompany"
    });
    
    return {
      permissions: permissions,
      hierarchy: hierarchy
    };
  `;

  const result = await runner.executeSafe(code);
  
  console.log('Execution result:', JSON.stringify(result, null, 2));
  
  await runner.cleanup();
}

async function example4_ChartGeneration() {
  console.log('\n=== Example 4: Generate Chart ===');
  
  const runner = new SandboxRunner();
  
  const code = `
    // Create chart data
    const chartData = [
      { label: "January", value: 150 },
      { label: "February", value: 230 },
      { label: "March", value: 180 },
      { label: "April", value: 290 }
    ];
    
    // Generate bar chart
    const chart = await MyPlatform_Chart_GenerateChart({
      chartType: "bar",
      title: "Monthly Sales",
      xLabel: "Month",
      yLabel: "Sales ($)",
      dataJson: JSON.stringify(chartData)
    });
    
    console.log('Chart generated:', chart.fileName);
    return chart;
  `;

  try {
    const result = await runner.execute(code);
    console.log('Chart info:', result);
  } catch (error) {
    console.error('Error:', error.message);
  } finally {
    await runner.cleanup();
  }
}

async function example5_ErrorHandling() {
  console.log('\n=== Example 5: Error Handling - Invalid Code ===');
  
  const runner = new SandboxRunner();
  
  // This code has an error - accessing undefined property
  const code = `
    const result = await MyPlatform_MyPermissions_Get({});
    // This will cause an error
    return result.nonexistent.property.access;
  `;

  const result = await runner.executeSafe(code);
  
  if (result.success) {
    console.log('Unexpected success:', result.result);
  } else {
    console.log('Expected error caught:', result.error);
    console.log('Execution time:', result.executionTime + 'ms');
  }
  
  await runner.cleanup();
}

async function example6_DataProcessing() {
  console.log('\n=== Example 6: Data Processing and Analysis ===');
  
  const runner = new SandboxRunner();
  
  const code = `
    // Get statistics with rates
    const params = {
      queryDateFrom: "2025-10-01",
      queryDateTo: "2025-10-31",
      product: "SSLCertificate",
      dataPartitioning: "Week"
    };
    
    const stats = await MyPlatform_Statistics_GetRates(params);
    
    // Process the data
    const processed = stats.result.map(item => ({
      period: item.resultDateFrom + ' to ' + item.resultDateTo,
      phase: item.provisioningPhase || 'All',
      successRate: item.percentangeOfSuccess || 0,
      failures: item.cumulativeKo || 0
    }));
    
    // Calculate average success rate
    const avgSuccessRate = processed.reduce((sum, item) => 
      sum + item.successRate, 0) / processed.length;
    
    return {
      summary: {
        totalPeriods: processed.length,
        averageSuccessRate: avgSuccessRate.toFixed(2) + '%'
      },
      details: processed
    };
  `;

  try {
    const result = await runner.execute(code);
    console.log('Analysis result:', JSON.stringify(result, null, 2));
  } catch (error) {
    console.error('Error:', error.message);
  } finally {
    await runner.cleanup();
  }
}

// Main execution
async function runExamples() {
  console.log('='.repeat(60));
  console.log('Hardened JavaScript Sandbox Runner - Examples');
  console.log('='.repeat(60));

  // Uncomment the examples you want to run:
  
  // await example1_SimpleToolCall();
  // await example2_ComplexQuery();
  await example3_SafeExecution();
  // await example4_ChartGeneration();
  // await example5_ErrorHandling();
  // await example6_DataProcessing();

  console.log('\n' + '='.repeat(60));
  console.log('Examples completed');
  console.log('='.repeat(60));
}

// Run examples
if (require.main === module) {
  runExamples().catch(console.error);
}

module.exports = {
  example1_SimpleToolCall,
  example2_ComplexQuery,
  example3_SafeExecution,
  example4_ChartGeneration,
  example5_ErrorHandling,
  example6_DataProcessing
};
