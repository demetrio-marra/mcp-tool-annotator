/**
 * Example demonstrating error handling with MCP tool calls
 * 
 * This example shows how to properly handle errors from MCP tools,
 * including validation errors and other runtime errors.
 */

// Simulated tool response structures
const successResponse = {
  content: [
    {
      type: "text",
      text: "Operation completed successfully"
    }
  ],
  isError: false
};

const errorResponse = {
  content: [
    {
      type: "text",
      text: "An error occurred invoking 'MyPlatform_Statistics_Get': Validation error in Get: The requested statistics exceed the maximum allowed size. Please narrow down your filter parameters."
    }
  ],
  isError: true
};

/**
 * Simulated MCP tool function with error handling
 */
async function simulatedToolCall(shouldFail = false) {
  // Simulate tool response
  const response = shouldFail ? errorResponse : successResponse;
  
  if (response.isError) {
    // Extract error message from content array
    const errorMessage = response.content && response.content[0] 
      ? response.content[0].text 
      : 'Unknown error occurred';
    
    // Return structured error response
    return {
      isError: true,
      content: response.content,
      errorMessage: errorMessage,
      toolName: 'MyPlatform_Statistics_Get'
    };
  }
  
  return response;
}

/**
 * Example 1: Basic error handling
 */
async function example1() {
  console.log('Example 1: Basic error handling');
  console.log('='.repeat(50));
  
  const result = await simulatedToolCall(true);
  
  if (result.isError) {
    console.error('Tool error detected:');
    console.error('  Tool name:', result.toolName);
    console.error('  Error message:', result.errorMessage);
    return;
  }
  
  console.log('Success:', result);
}

/**
 * Example 2: Complete error handling pattern with try-catch
 */
async function example2() {
  console.log('\nExample 2: Complete error handling pattern');
  console.log('='.repeat(50));
  
  try {
    const result = await simulatedToolCall(true);
    
    if (result.isError) {
      console.error('MCP tool returned an error:');
      console.error('  Tool:', result.toolName);
      console.error('  Message:', result.errorMessage);
      
      // Access full error content if needed
      result.content.forEach((item, index) => {
        if (item.type === 'text') {
          console.error(`  Content[${index}]:`, item.text);
        }
      });
      
      return null;
    }
    
    // Process successful result
    console.log('Success:', result);
    return result;
  } catch (error) {
    console.error('Unexpected error:', error.message);
    return null;
  }
}

/**
 * Example 3: Retry logic with error handling
 */
async function example3() {
  console.log('\nExample 3: Retry logic with error handling');
  console.log('='.repeat(50));
  
  const maxRetries = 3;
  let attempt = 0;
  
  while (attempt < maxRetries) {
    attempt++;
    console.log(`Attempt ${attempt}/${maxRetries}...`);
    
    const result = await simulatedToolCall(attempt < maxRetries); // Fail first 2 times
    
    if (result.isError) {
      console.warn(`Attempt ${attempt} failed:`, result.errorMessage);
      
      if (attempt < maxRetries) {
        console.log('Retrying...');
        await new Promise(resolve => setTimeout(resolve, 1000));
        continue;
      }
      
      console.error('Max retries reached. Giving up.');
      return null;
    }
    
    console.log('Success on attempt', attempt);
    return result;
  }
}

/**
 * Example 4: Processing multiple tool calls with error handling
 */
async function example4() {
  console.log('\nExample 4: Multiple tool calls with error handling');
  console.log('='.repeat(50));
  
  const toolCalls = [
    { name: 'tool1', shouldFail: false },
    { name: 'tool2', shouldFail: true },
    { name: 'tool3', shouldFail: false },
    { name: 'tool4', shouldFail: true }
  ];
  
  const results = {
    successful: [],
    failed: []
  };
  
  for (const { name, shouldFail } of toolCalls) {
    console.log(`Calling ${name}...`);
    const result = await simulatedToolCall(shouldFail);
    
    if (result.isError) {
      console.warn(`  ✗ ${name} failed:`, result.errorMessage);
      results.failed.push({ name, error: result.errorMessage });
    } else {
      console.log(`  ✓ ${name} succeeded`);
      results.successful.push({ name, result });
    }
  }
  
  console.log('\nSummary:');
  console.log(`  Successful: ${results.successful.length}`);
  console.log(`  Failed: ${results.failed.length}`);
  
  return results;
}

/**
 * Example 5: Custom error handling based on error message
 */
async function example5() {
  console.log('\nExample 5: Custom error handling based on error message');
  console.log('='.repeat(50));
  
  const result = await simulatedToolCall(true);
  
  if (result.isError) {
    const errorMsg = result.errorMessage.toLowerCase();
    
    if (errorMsg.includes('validation error')) {
      console.error('Validation Error: Please check your input parameters');
      console.error('Suggestion: Narrow down your filter parameters');
    } else if (errorMsg.includes('maximum allowed size')) {
      console.error('Size Limit Error: Request too large');
      console.error('Suggestion: Reduce the scope of your request');
    } else if (errorMsg.includes('timeout')) {
      console.error('Timeout Error: Request took too long');
      console.error('Suggestion: Try again later or reduce complexity');
    } else {
      console.error('Unknown Error:', result.errorMessage);
    }
    
    return null;
  }
  
  console.log('Success:', result);
  return result;
}

// Run all examples
async function main() {
  console.log('MCP Tool Error Handling Examples');
  console.log('='.repeat(50));
  console.log('');
  
  await example1();
  await example2();
  await example3();
  await example4();
  await example5();
  
  console.log('\n' + '='.repeat(50));
  console.log('All examples completed!');
}

// Run if executed directly
if (require.main === module) {
  main().catch(console.error);
}

module.exports = {
  simulatedToolCall,
  example1,
  example2,
  example3,
  example4,
  example5
};
