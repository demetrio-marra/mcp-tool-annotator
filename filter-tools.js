#!/usr/bin/env node

/**
 * MCP Tools Filter
 * Filters the generated annotation file to include only specified tools
 * 
 * Usage:
 *   node filter-tools.js "tool1,tool2,tool3" [inputFile] [outputFile]
 * 
 * Example:
 *   node filter-tools.js "MyCompany_CompanyInfo_GetAllProductNames,MyPlatform_Statistics_Get"
 *   node filter-tools.js "MyCompany_CompanyInfo_GetAllProductNames" ./mcp-tools-annotations.ts ./filtered-tools.ts
 */

const fs = require('fs').promises;
const path = require('path');

class ToolFilter {
  constructor() {
    this.baseTypes = [
      'MCPToolError',
      'MCPToolSuccess',
      'MCPToolResponse'
    ];
  }

  /**
   * Convert tool name to interface name (same logic as in annotator)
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
   * Parse the annotation file and extract sections
   */
  async parseAnnotationFile(filePath) {
    const content = await fs.readFile(filePath, 'utf-8');
    const lines = content.split('\n');
    
    const sections = {
      header: '',
      baseTypes: new Map(),
      interfaces: new Map(),
      functions: new Map(),
      exports: []
    };

    const baseTypeNames = ['MCPToolError', 'MCPToolSuccess', 'MCPToolResponse'];
    
    let i = 0;
    let inHeader = true;
    
    while (i < lines.length) {
      const line = lines[i];
      
      // Check for interface declaration
      const interfaceMatch = line.match(/^interface\s+(\w+)\s*\{/);
      if (interfaceMatch) {
        if (inHeader) {
          // Capture everything before this as header
          sections.header = lines.slice(0, i).join('\n');
          inHeader = false;
        }
        
        const interfaceName = interfaceMatch[1];
        const block = [];
        let bracketCount = 0;
        
        // Count brackets in the first line
        for (const char of line) {
          if (char === '{') bracketCount++;
          if (char === '}') bracketCount--;
        }
        block.push(line);
        i++;
        
        // Continue until brackets are balanced
        while (i < lines.length && bracketCount > 0) {
          const currentLine = lines[i];
          block.push(currentLine);
          
          for (const char of currentLine) {
            if (char === '{') bracketCount++;
            if (char === '}') bracketCount--;
          }
          
          i++;
        }
        
        const blockText = block.join('\n');
        if (baseTypeNames.includes(interfaceName)) {
          sections.baseTypes.set(interfaceName, blockText);
        } else {
          sections.interfaces.set(interfaceName, blockText);
        }
        continue;
      }
      
      // Check for type alias declaration (with optional generics)
      const typeMatch = line.match(/^type\s+(\w+)(?:<[^>]+>)?\s*=/);
      if (typeMatch) {
        if (inHeader) {
          sections.header = lines.slice(0, i).join('\n');
          inHeader = false;
        }
        
        const typeName = typeMatch[1];
        const block = [line];
        
        // If the type definition is on one line, we're done
        if (line.includes(';')) {
          i++;
        } else {
          // Continue until semicolon (for multi-line type defs)
          i++;
          while (i < lines.length) {
            const currentLine = lines[i];
            block.push(currentLine);
            i++;
            if (currentLine.includes(';')) {
              break;
            }
          }
        }
        
        const blockText = block.join('\n');
        if (baseTypeNames.includes(typeName)) {
          sections.baseTypes.set(typeName, blockText);
        } else {
          sections.interfaces.set(typeName, blockText);
        }
        continue;
      }
      
      // Check for function JSDoc comment
      if (line.trim() === '/**') {
        // Look ahead to see if this is a tool annotation
        let isToolDoc = false;
        let toolName = null;
        
        for (let j = i; j < Math.min(i + 20, lines.length); j++) {
          const lookAheadLine = lines[j];
          const toolMatch = lookAheadLine.match(/@tool\s+(\S+)/);
          if (toolMatch) {
            isToolDoc = true;
            toolName = toolMatch[1];
            break;
          }
          if (lookAheadLine.includes('*/')) {
            break;
          }
        }
        
        if (isToolDoc && toolName) {
          const block = [];
          
          // Collect JSDoc and function declaration
          while (i < lines.length) {
            const currentLine = lines[i];
            block.push(currentLine);
            i++;
            
            // End at function declaration
            if (currentLine.match(/^declare\s+function.*;\s*$/)) {
              break;
            }
          }
          
          sections.functions.set(toolName, block.join('\n'));
          continue;
        }
      }
      
      i++;
    }

    return sections;
  }

  /**
   * Find all interfaces referenced in a function or interface block
   */
  findReferencedInterfaces(block) {
    const interfaces = new Set();
    
    // Match interface names in type definitions
    const matches = block.matchAll(/\b([A-Z]\w+(?:Params|Result))\b/g);
    for (const match of matches) {
      interfaces.add(match[1]);
    }

    return Array.from(interfaces);
  }

  /**
   * Filter annotation file to include only specified tools
   */
  async filterTools(toolNames, inputFile, outputFile) {
    console.log(`Reading annotation file: ${inputFile}`);
    const sections = await this.parseAnnotationFile(inputFile);

    // Parse tool names
    const requestedTools = new Set(
      toolNames.split(',').map(t => t.trim()).filter(t => t)
    );

    console.log(`\nFiltering for tools: ${Array.from(requestedTools).join(', ')}`);

    // Find matching functions
    const matchedFunctions = [];
    const matchedToolNames = new Set();
    const requiredInterfaces = new Set();

    for (const [toolName, funcBlock] of sections.functions) {
      if (requestedTools.has(toolName)) {
        matchedFunctions.push(funcBlock);
        matchedToolNames.add(toolName);
        
        // Find all interfaces referenced by this function
        const refs = this.findReferencedInterfaces(funcBlock);
        refs.forEach(ref => requiredInterfaces.add(ref));
        
        console.log(`  ✓ Found tool: ${toolName}`);
        console.log(`    Required interfaces: ${refs.join(', ')}`);
      }
    }

    // Recursively find dependent interfaces
    let previousSize = 0;
    while (previousSize !== requiredInterfaces.size) {
      previousSize = requiredInterfaces.size;
      
      for (const [interfaceName, interfaceBlock] of sections.interfaces) {
        if (requiredInterfaces.has(interfaceName)) {
          const refs = this.findReferencedInterfaces(interfaceBlock);
          refs.forEach(ref => {
            if (!this.baseTypes.includes(ref) && sections.interfaces.has(ref)) {
              requiredInterfaces.add(ref);
            }
          });
        }
      }
    }

    console.log(`\nTotal interfaces needed: ${requiredInterfaces.size}`);

    // Get matched interfaces in order
    const matchedInterfaces = [];
    for (const [interfaceName, interfaceBlock] of sections.interfaces) {
      if (requiredInterfaces.has(interfaceName)) {
        matchedInterfaces.push(interfaceBlock);
      }
    }

    // Build filtered content
    const filteredContent = [];
    
    // Add header
    filteredContent.push(sections.header.trim());
    filteredContent.push('');

    // Add base types (always include these)
    const baseTypesContent = [];
    for (const baseTypeName of this.baseTypes) {
      if (sections.baseTypes.has(baseTypeName)) {
        baseTypesContent.push(sections.baseTypes.get(baseTypeName));
      }
    }
    if (baseTypesContent.length > 0) {
      filteredContent.push(baseTypesContent.join('\n\n'));
      filteredContent.push('');
    }

    // Add interfaces
    if (matchedInterfaces.length > 0) {
      filteredContent.push(matchedInterfaces.join('\n\n'));
      filteredContent.push('');
    }

    // Add functions
    filteredContent.push(matchedFunctions.join('\n\n'));

    // Add exports
    const exportBlock = `
// Export all tool function declarations
export {
${Array.from(matchedToolNames).map(t => `  ${this.toFunctionName(t)}`).join(',\n')}
};
`;
    filteredContent.push(exportBlock);

    // Write output
    const output = filteredContent.join('\n');
    await fs.writeFile(outputFile, output, 'utf-8');

    console.log(`\n✓ Filtered annotation file saved to: ${outputFile}`);
    console.log(`  Tools included: ${matchedToolNames.size}`);
    console.log(`  Interfaces included: ${matchedInterfaces.length}`);

    // Show missing tools
    const missingTools = Array.from(requestedTools).filter(t => !matchedToolNames.has(t));
    if (missingTools.length > 0) {
      console.log(`\n⚠ Warning: Tools not found: ${missingTools.join(', ')}`);
    }

    return {
      toolCount: matchedToolNames.size,
      interfaceCount: matchedInterfaces.length,
      missingTools
    };
  }
}

/**
 * Main execution
 */
async function main() {
  const args = process.argv.slice(2);

  if (args.length < 1) {
    console.error(`
Usage: node filter-tools.js <tool-names> [input-file] [output-file]

Arguments:
  tool-names   : Comma-separated list of tool names to include
  input-file   : Path to annotation file (default: ./mcp-tools-annotations.ts)
  output-file  : Path to output file (default: ./filtered-tools.ts)

Examples:
  node filter-tools.js "MyCompany_CompanyInfo_GetAllProductNames"
  node filter-tools.js "MyCompany_CompanyInfo_GetAllProductNames,MyPlatform_Statistics_Get"
  node filter-tools.js "MyCompany_CompanyInfo_GetAllProductNames" ./mcp-tools-annotations.ts ./my-tools.ts

This will create a new annotation file containing only the specified tools
and their required interface definitions.
    `);
    process.exit(1);
  }

  const toolNames = args[0];
  const inputFile = args[1] || './mcp-tools-annotations.ts';
  const outputFile = args[2] || './filtered-tools.ts';

  const filter = new ToolFilter();

  try {
    await filter.filterTools(toolNames, inputFile, outputFile);
  } catch (error) {
    console.error('Error:', error.message);
    console.error(error.stack);
    process.exit(1);
  }
}

// Run if executed directly
if (require.main === module) {
  main().catch(console.error);
}

module.exports = { ToolFilter };
