/**
 * Test the simplified MCP API with structuredContent
 */

const tools = require('../mcp-tools-impl.js');

async function testSimplifiedAPI() {
  console.log('=== Testing Simplified MCP API ===\n');
    tools.mcpClient.setAgentId("agent-1c12d08c-ca82-4cd1-adbb-250c15d8e039");
  try {
    // Test 1: Get all product names
    console.log('Test 1: Getting all product names...');
    const productsResult = await tools.MyCompany_CompanyInfo_GetAllProductNames({});
    
    if (productsResult.isError) {
      console.error('❌ Error:', productsResult.error);
    } else {
      // Direct access to structuredContent - no need to parse JSON
      console.log('✅ Success! Found', productsResult.result.length, 'products');
      console.log('First few products:', productsResult.result.slice(0, 3));
      console.log('Response type:', typeof productsResult);
      console.log('Result type:', typeof productsResult.result);
    }

    console.log('\n' + '='.repeat(50) + '\n');

    // Test 2: Get products hierarchy
    console.log('Test 2: Getting products hierarchy...');
    const hierarchyResult = await tools.MyCompany_CompanyInfo_GetProductsHierarchy({});
    
    if (hierarchyResult.isError) {
      console.error('❌ Error:', hierarchyResult.error);
    } else {
      // Deserialized object - can access properties directly
      console.log('✅ Success! Found', hierarchyResult.result.length, 'hierarchy entries');
      console.log('First entry:', hierarchyResult.result[0]);
      console.log('Structure:', {
        company: hierarchyResult.result[0]?.company,
        family: hierarchyResult.result[0]?.family,
        product: hierarchyResult.result[0]?.product
      });
    }

    console.log('\n' + '='.repeat(50) + '\n');

    // Test 3: Test error handling with invalid ID
    console.log('Test 3: Testing error handling with invalid ID...');
    const errorResult = await tools.MyPlatform_ProvisioningInfo_GetById({ 
      id: 'invalid-id-format' 
    });
    
    if (errorResult.isError) {
      console.log('✅ Error correctly caught:', errorResult.error);
    } else {
      console.log('Result:', errorResult);
    }

    console.log('\n' + '='.repeat(50) + '\n');
    console.log('✅ All tests completed!\n');

  } catch (error) {
    console.error('❌ Unexpected error:', error.message);
    console.error(error.stack);
  } finally {
    // Clean up connection
    await tools.mcpClient.close();
    console.log('Connection closed.');
  }
}

// Run the test
testSimplifiedAPI().catch(console.error);
