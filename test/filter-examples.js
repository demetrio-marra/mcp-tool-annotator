/**
 * Example: Filter tools for a specific use case
 */

const { ToolFilter } = require('../filter-tools.js');

async function example() {
  const filter = new ToolFilter();

  // Example 1: Filter for statistics-related tools only
  console.log('=== Example 1: Statistics Tools ===\n');
  await filter.filterTools(
    'MyPlatform_Statistics_Get,MyPlatform_Statistics_GetRates,MyPlatform_Statistics_GetAverageDuration',
    './mcp-tools-annotations.ts',
    './stats-tools.ts'
  );

  console.log('\n' + '='.repeat(60) + '\n');

  // Example 2: Filter for company info tools only
  console.log('=== Example 2: Company Info Tools ===\n');
  await filter.filterTools(
    'MyCompany_CompanyInfo_GetAllProductNames,MyCompany_CompanyInfo_GetProductsHierarchy,MyCompany_CompanyInfo_FindProductHierarchy',
    './mcp-tools-annotations.ts',
    './company-tools.ts'
  );

  console.log('\n' + '='.repeat(60) + '\n');

  // Example 3: Filter for a single tool
  console.log('=== Example 3: Single Tool ===\n');
  await filter.filterTools(
    'MyPlatform_Chart_GenerateChart',
    './mcp-tools-annotations.ts',
    './chart-only.ts'
  );

  console.log('\n✅ All examples completed!\n');
}

example().catch(console.error);
