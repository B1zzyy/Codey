// Test case interface
export interface TestCase {
  inputs: Record<string, string>; // Map of parameter names to values
  expectedOutput: string;
  description?: string;
  // For design problems with sequential operations
  operations?: string[]; // e.g., ["FreqStack","push","push","pop"]
  operationArgs?: string[][]; // e.g., [[],[5],[7],[]]
  expectedOutputs?: string[]; // e.g., [null, null, null, 5]
}

export interface TestResult {
  testCase: TestCase;
  actualOutput: string | null;
  passed: boolean;
  error?: string;
  runtime?: number;
}

// Parse test cases from LeetCode's exampleTestcases string
export function parseTestCasesFromString(exampleTestcases: string, codeTemplate?: string): TestCase[] {
  const testCases: TestCase[] = [];
  
  if (!exampleTestcases || exampleTestcases.trim() === '') {
    return testCases;
  }
  
  // Extract parameter names from code template if provided
  const paramNames: string[] = [];
  if (codeTemplate) {
    // Try to extract function parameters
    // Pattern: function(param1, param2) or (param1, param2) =>
    const funcMatch = codeTemplate.match(/(?:function\s*\w*\s*\(|\(|def\s+\w+\s*\()\s*([^)]+)\s*\)/);
    if (funcMatch && funcMatch[1]) {
      paramNames.push(...funcMatch[1].split(',').map(p => p.trim().split(':')[0].split('=')[0].trim()).filter(p => p));
    }
  }
  
  try {
    // Try to parse as JSON first (for design problems)
    const parsed = JSON.parse(exampleTestcases);
    if (Array.isArray(parsed) && Array.isArray(parsed[0])) {
      // This is likely a design problem with operations
      // Format: [["operation1", "operation2"], [[arg1], [arg2]]]
      // Will be handled by HTML parsing
      return testCases;
    }
  } catch {
    // Not JSON, continue with string parsing
  }
  
  // Split by newlines - each line is a parameter value
  const lines = exampleTestcases.split('\n').filter(l => l.trim());
  
  if (lines.length === 0) return testCases;
  
  // Create test case with inputs
  const inputs: Record<string, string> = {};
  
  lines.forEach((line, index) => {
    const trimmed = line.trim();
    if (trimmed) {
      // Determine parameter name
      const paramName = paramNames[index] || `param${index + 1}`;
      
      // Try to parse as JSON value, otherwise use as string
      try {
        const parsed = JSON.parse(trimmed);
        // Keep as JSON string for complex types (arrays, objects)
        inputs[paramName] = JSON.stringify(parsed);
      } catch {
        // Not JSON, use as string (but try to preserve format)
        inputs[paramName] = trimmed;
      }
    }
  });
  
  if (Object.keys(inputs).length > 0) {
    testCases.push({
      inputs,
      expectedOutput: '', // Will be filled from HTML examples
      description: 'Test case from exampleTestcases',
    });
  }
  
  return testCases;
}

// Extract parameter names from code template
function extractParameterNames(codeTemplate: string): string[] {
  const paramNames: string[] = [];
  
  if (!codeTemplate) return paramNames;
  
  // Pattern 1: JavaScript class method (LeetCode common pattern): class Solution { method(params) {} }
  // Match the first method definition in a class
  let match = codeTemplate.match(/class\s+\w+\s*\{[^}]*?(\w+)\s*\(([^)]*?)\)\s*\{/);
  if (match && match[2] !== undefined) {
    const paramsStr = match[2].trim();
    if (paramsStr === '') {
      // Empty parameters
      return [];
    }
    const params = paramsStr.split(',').map(p => {
      return p.trim()
        .split(':')[0]  // Remove TypeScript type
        .split('=')[0]  // Remove default value
        .split(' ')[0]  // Take first word
        .trim();
    }).filter(p => p && p !== 'self');
    if (params.length > 0) {
      return params;
    }
  }
  
  // Pattern 2: JavaScript - var/const/let function = function(params)
  // LeetCode pattern: var functionName = function(param1, param2) { };
  match = codeTemplate.match(/(?:var|const|let)\s+\w+\s*=\s*function\s*\(([^)]*?)\)/);
  if (match && match[1] !== undefined) {
    const paramsStr = match[1].trim();
    if (paramsStr === '') {
      return [];
    }
    const params = paramsStr.split(',').map(p => {
      return p.trim()
        .split(':')[0]
        .split('=')[0]
        .split(' ')[0]
        .trim();
    }).filter(p => p && p !== 'self');
    if (params.length > 0) {
      return params;
    }
  }
  
  // Pattern 3: JavaScript - function name(params)
  match = codeTemplate.match(/function\s+\w+\s*\(([^)]*?)\)/);
  if (match && match[1] !== undefined) {
    const paramsStr = match[1].trim();
    if (paramsStr === '') {
      return [];
    }
    const params = paramsStr.split(',').map(p => {
      return p.trim()
        .split(':')[0]
        .split('=')[0]
        .split(' ')[0]
        .trim();
    }).filter(p => p && p !== 'self');
    if (params.length > 0) {
      return params;
    }
  }
  
  // Pattern 3: Python function: def name(params):
  match = codeTemplate.match(/def\s+\w+\s*\(([^)]+)\)/);
  if (match && match[1]) {
    const paramsStr = match[1].trim();
    if (paramsStr && paramsStr !== '') {
      const params = paramsStr.split(',').map(p => {
        return p.trim()
          .split(':')[0]  // Remove type hint
          .split('=')[0]  // Remove default value
          .trim();
      }).filter(p => p && p !== 'self');
      if (params.length > 0) {
        return params;
      }
    }
  }
  
  // Pattern 4: Java/C++ method: returnType methodName(params)
  match = codeTemplate.match(/(?:public|private|protected)?\s*(?:\w+\s+)*\w+\s+(\w+)\s*\(([^)]+)\)/);
  if (match && match[2]) {
    const paramsStr = match[2].trim();
    if (paramsStr && paramsStr !== '') {
      const params = paramsStr.split(',').map(p => {
        const trimmed = p.trim();
        // For Java/C++, param format is usually "Type name" or just "name"
        const parts = trimmed.split(/\s+/);
        return parts.length > 1 ? parts[parts.length - 1] : trimmed;
      }).filter(p => p);
      if (params.length > 0) {
        return params;
      }
    }
  }
  
  return paramNames;
}

// Extract test cases from exampleTestcases API field ONLY (no HTML parsing for inputs)
export function extractTestCasesFromContent(problemContent: string, exampleTestcases?: string, codeTemplate?: string): TestCase[] {
  const testCases: TestCase[] = [];
  
  // Use ONLY exampleTestcases from API (most reliable source)
  if (!exampleTestcases || !exampleTestcases.trim()) {
    console.warn('⚠️ No exampleTestcases provided');
    return testCases;
  }
  
  // Extract parameter names from code template
  const paramNames = codeTemplate ? extractParameterNames(codeTemplate) : [];
  
  // Parse exampleTestcases - each line is a parameter value
  // If function has N parameters, then N consecutive lines = 1 test case
  const lines = exampleTestcases.split('\n').filter(l => l.trim());
  
  if (lines.length === 0) {
    console.warn('⚠️ No lines found in exampleTestcases');
    return testCases;
  }
  
  // Determine number of parameters
  // If we couldn't extract parameter names, assume 1 parameter (most common case)
  // This means each line is a separate test case
  const numParams = paramNames.length > 0 ? paramNames.length : 1;
  
  // Calculate number of test cases
  const numTestCases = Math.floor(lines.length / numParams);
  
  // Debug logging
  console.log('📊 Test case extraction details:', {
    codeTemplate: codeTemplate?.substring(0, 200) || 'NO TEMPLATE',
    paramNames,
    numParams,
    linesCount: lines.length,
    numTestCases,
    firstFewLines: lines.slice(0, 5),
    allLines: lines
  });
  
  // Validate: if we have leftover lines, something is wrong
  if (lines.length % numParams !== 0) {
    console.warn(`⚠️ Warning: ${lines.length} lines with ${numParams} parameters = ${numTestCases} test cases, but ${lines.length % numParams} lines leftover. This might indicate incorrect parameter count.`);
  }
  
  // Group lines: each test case has numParams lines
  for (let testCaseIndex = 0; testCaseIndex < numTestCases; testCaseIndex++) {
    const startLineIndex = testCaseIndex * numParams;
    const testCaseLines = lines.slice(startLineIndex, startLineIndex + numParams);
    
    if (testCaseLines.length !== numParams) {
      console.warn(`⚠️ Test case ${testCaseIndex + 1}: Expected ${numParams} lines, got ${testCaseLines.length}. Skipping.`);
      continue;
    }
    
    const inputs: Record<string, string> = {};
    
    testCaseLines.forEach((line, paramIndex) => {
      const trimmed = line.trim();
      if (trimmed) {
        // Use extracted parameter name, or fallback to param1, param2, etc.
        const paramName = paramIndex < paramNames.length ? paramNames[paramIndex] : `param${paramIndex + 1}`;
        
        // Try to parse as JSON, otherwise use as string
        try {
          const parsed = JSON.parse(trimmed);
          inputs[paramName] = JSON.stringify(parsed);
        } catch {
          inputs[paramName] = trimmed;
        }
      }
    });
    
    if (Object.keys(inputs).length === 0) {
      console.warn(`⚠️ Test case ${testCaseIndex + 1}: No inputs extracted. Skipping.`);
      continue;
    }
    
    // Get expected output from HTML examples (only for output, not inputs)
    let expectedOutput = '';
    if (problemContent) {
      const htmlOutputs = extractExpectedOutputsFromHTML(problemContent);
      
      console.log(`🔗 Mapping expected output for test case ${testCaseIndex + 1}:`, {
        testCaseIndex,
        htmlOutputsCount: htmlOutputs.length,
        htmlOutputs,
        willUse: htmlOutputs[testCaseIndex] || 'NONE',
        allOutputs: htmlOutputs.map((o, i) => ({ index: i, output: o }))
      });
      
      // Use the output at the correct index (testCaseIndex corresponds to test case number - 1)
      // Example: Test case 1 → index 0, Test case 2 → index 1
      if (testCaseIndex < htmlOutputs.length && htmlOutputs[testCaseIndex]) {
        expectedOutput = htmlOutputs[testCaseIndex];
      } else {
        // If we don't have an output for this index, leave it empty
        expectedOutput = '';
        console.warn(`⚠️ No expected output found for test case ${testCaseIndex + 1} (index ${testCaseIndex})`);
      }
    }
    
    testCases.push({
      inputs,
      expectedOutput,
      description: `Test case ${testCases.length + 1}`,
    });
  }
  
  console.log(`✅ Extracted ${testCases.length} test case(s) from ${lines.length} line(s) with ${numParams} parameter(s) each`);
  
  return testCases;
}

// Extract only expected outputs from HTML (not inputs)
function extractExpectedOutputsFromHTML(problemContent: string): string[] {
  const outputs: string[] = [];
  
  if (!problemContent) return outputs;
  
  // Strategy: Use regex on raw HTML to find all Output: patterns
  // This is more reliable than DOM parsing for LeetCode's structure
  const fullText = problemContent;
  
  // Find all example blocks - LeetCode format: <strong>Example X:</strong> ... <strong>Output:</strong> value
  // We'll split by "Example" and extract outputs from each block
  const exampleBlocks: string[] = [];
  
  // Split by Example patterns (case insensitive)
  const exampleMatches = fullText.matchAll(/Example\s+(\d+):([\s\S]*?)(?=Example\s+\d+:|$)/gi);
  
  for (const match of exampleMatches) {
    const exampleNum = parseInt(match[1]);
    const block = match[2] || '';
    exampleBlocks.push(block);
    
    // Try multiple patterns to find Output
    const outputPatterns = [
      // Pattern 1: <strong>Output:</strong> "value" or <strong>Output:</strong> value
      /<strong[^>]*>Output[:\s]*<\/strong>\s*"([^"]+)"/i,
      /<strong[^>]*>Output[:\s]*<\/strong>\s*'([^']+)'/i,
      /<strong[^>]*>Output[:\s]*<\/strong>\s*([^\n<]+?)(?:\s*(?:<|Explanation|Example|$))/i,
      // Pattern 2: Output: "value" (without strong tags)
      /Output[:\s]+"([^"]+)"/i,
      /Output[:\s]+'([^']+)'/i,
      /Output[:\s]+([^\n<]+?)(?:\s*(?:Explanation|Example|$|<\/[^>]+>))/i,
      // Pattern 3: Look for <pre> or <code> blocks that might contain output
      /<pre[^>]*>[\s\S]*?Output[:\s]*([^\n<]+?)[\s\S]*?<\/pre>/i,
      /<code[^>]*>[\s\S]*?Output[:\s]*([^\n<]+?)[\s\S]*?<\/code>/i,
    ];
    
    let foundOutput = false;
    for (const pattern of outputPatterns) {
      const outputMatch = block.match(pattern);
      if (outputMatch) {
        let output = outputMatch[1] || outputMatch[0].replace(/Output[:\s]+/i, '').trim();
        // Remove HTML tags
        output = output.replace(/<[^>]+>/g, '').trim();
        // Remove common prefixes/suffixes
        output = output.replace(/^(Output[:\s]+)/i, '').trim();
        // Clean up quotes
        if ((output.startsWith('"') && output.endsWith('"')) || (output.startsWith("'") && output.endsWith("'"))) {
          output = output.slice(1, -1);
        }
        // Remove trailing Explanation text
        output = output.split(/\s+Explanation/i)[0].trim();
        
        if (output && output.length > 0) {
          // Ensure we have the right index (exampleNum - 1 for 0-based array)
          while (outputs.length < exampleNum) {
            outputs.push(''); // Fill gaps with empty strings
          }
          outputs[exampleNum - 1] = output;
          foundOutput = true;
          break;
        }
      }
    }
    
    if (!foundOutput) {
      console.warn(`⚠️ Could not extract output for Example ${exampleNum}`);
    }
  }
  
  // Also try a simpler approach: find all "Output:" patterns in order
  if (outputs.length === 0) {
    const allOutputMatches = fullText.matchAll(/Output[:\s]+(?:<[^>]+>)*([^\n<]+?)(?:\s*(?:Explanation|Example\s+\d+:|$|<\/[^>]+>))/gi);
    for (const match of allOutputMatches) {
      let output = match[1].trim();
      output = output.replace(/<[^>]+>/g, '').trim();
      if ((output.startsWith('"') && output.endsWith('"')) || (output.startsWith("'") && output.endsWith("'"))) {
        output = output.slice(1, -1);
      }
      if (output && !outputs.includes(output)) {
        outputs.push(output);
      }
    }
  }
  
  // Don't filter - keep the array with correct indices (Example 1 → index 0, Example 2 → index 1, etc.)
  // This ensures the mapping in extractTestCasesFromContent is correct
  // Fill any missing indices with empty strings to maintain correct mapping
  const maxIndex = outputs.length > 0 ? outputs.length - 1 : 0;
  const finalOutputs: string[] = [];
  for (let i = 0; i <= maxIndex; i++) {
    finalOutputs[i] = outputs[i] || '';
  }
  
  console.log('📋 Extracted expected outputs from HTML:', {
    count: finalOutputs.filter(o => o.length > 0).length,
    outputs: finalOutputs,
    rawOutputs: outputs,
    exampleBlocksCount: exampleBlocks.length,
    indices: finalOutputs.map((o, i) => ({ index: i, output: o }))
  });
  
  return finalOutputs;
}

// Extract test cases from HTML content only
function extractTestCasesFromHTML(problemContent: string): TestCase[] {
  const testCases: TestCase[] = [];
  
  if (!problemContent) return testCases;
  
  // Create a temporary DOM element to parse HTML
  const parser = new DOMParser();
  const doc = parser.parseFromString(problemContent, 'text/html');
  
  // Find all example blocks - LeetCode uses <strong>Example X:</strong> format
  // Use a Set to track which examples we've already processed
  const processedExamples = new Set<string>();
  const allElements = doc.querySelectorAll('*');
  
  allElements.forEach((element) => {
    const text = element.textContent || '';
    
    // Look for "Example" followed by a number
    const exampleMatch = text.match(/Example\s+(\d+):/i);
    if (exampleMatch) {
      const exampleNum = exampleMatch[1];
      // Skip if we've already processed this example
      if (processedExamples.has(exampleNum)) {
        return;
      }
      processedExamples.add(exampleNum);
      // Get the parent container (usually a <p> or <div>)
      let container = element.parentElement;
      if (!container) return;
      
      // Get all text from this example block
      const exampleText = container.textContent || '';
      
      // Extract Input and Output using regex
      // Be more precise - stop at "Output" keyword, not just any text
      let inputStr = '';
      let outputStr = '';
      
      // Try to find input in code/pre blocks first (LeetCode often puts examples in code blocks)
      const codeBlocks = container.querySelectorAll('pre, code');
      let foundInCodeBlock = false;
      
      for (const codeBlock of codeBlocks) {
        const codeText = codeBlock.textContent || '';
        // Check if this code block contains parameter assignments
        if (codeText.includes('=') && (codeText.match(/\w+\s*=\s*/g) || []).length > 0) {
          // This might be the input section
          const lines = codeText.split('\n').filter(l => l.trim());
          const inputLines: string[] = [];
          
          for (const line of lines) {
            // Look for lines with parameter assignments
            if (line.match(/\w+\s*=\s*/)) {
              inputLines.push(line.trim());
            }
          }
          
          if (inputLines.length > 0) {
            inputStr = inputLines.join('\n');
            foundInCodeBlock = true;
            break;
          }
        }
      }
      
      // If not found in code blocks, try regex on full text
      if (!foundInCodeBlock) {
        // Find Input section - look for "Input" followed by content until "Output"
        // But be more careful - look for actual parameter assignments
        const inputMatch = exampleText.match(/Input[:\s\n]+([\s\S]*?)(?=\s*(?:Output|Explanation))/i);
        if (inputMatch) {
          inputStr = inputMatch[1].trim();
        }
      }
      
      // Find Output section - look for "Output" followed by content until "Explanation" or end
      const outputMatch = exampleText.match(/Output[:\s\n]+([\s\S]*?)(?=\s*(?:Explanation|Example\s+\d+:|$))/i);
      if (outputMatch) {
        outputStr = outputMatch[1].trim();
      }
      
      if (inputStr && outputStr) {
        
        // Check if this is a design problem with sequential operations
        // Format: ["FreqStack","push","push","pop"] and [[],[5],[7],[]]
        // The input might be on multiple lines
        const allInputLines = inputStr.split('\n').map(l => l.trim()).filter(l => l);
        
        // Look for array patterns
        const hasOperationsArray = inputStr.includes('["') && inputStr.includes('"]');
        const hasArgsArray = inputStr.includes('[[[') || inputStr.includes('[[],');
        
        if (hasOperationsArray && hasArgsArray) {
          // This is a design problem with sequential operations
          const operations: string[] = [];
          const operationArgs: string[][] = [];
          
          // Parse operations array - find the first array with string elements
          // The input format is usually: ["FreqStack","push","push","pop"] on one line
          // and [[],[5],[7],[]] on another line
          try {
            // Try to find the operations array (first array with string elements)
            for (const line of allInputLines) {
              try {
                const parsed = JSON.parse(line.trim());
                if (Array.isArray(parsed) && parsed.length > 0 && typeof parsed[0] === 'string') {
                  operations.push(...parsed);
                  break; // Found the operations array
                }
              } catch {}
            }
            
            // If still not found, try regex extraction
            if (operations.length === 0) {
              const ops = inputStr.match(/"([^"]+)"/g) || [];
              operations.push(...ops.map(op => op.slice(1, -1)));
            }
          } catch {}
          
          // Parse arguments array - find nested arrays
          // The arguments array is usually on a separate line: [[],[5],[7],[]]
          try {
            // Try to find the arguments array (array of arrays)
            for (const line of allInputLines) {
              try {
                const parsed = JSON.parse(line.trim());
                if (Array.isArray(parsed) && parsed.length > 0) {
                  // Check if it's an array of arrays (arguments format)
                  if (Array.isArray(parsed[0]) || parsed[0] === null || parsed.length === operations.length) {
                    parsed.forEach((arr: any) => {
                      if (Array.isArray(arr)) {
                        operationArgs.push(arr.map((a: any) => String(a)));
                      } else if (arr === null || arr === undefined) {
                        operationArgs.push([]);
                      } else {
                        operationArgs.push([String(arr)]);
                      }
                    });
                    break; // Found the arguments array
                  }
                }
              } catch {}
            }
            
            // If still not found, try regex extraction
            if (operationArgs.length === 0) {
              const argsPattern = /\[\[([^\]]*)\](?:,\s*\[([^\]]*)\])*\]/g;
              let argsMatch;
              const allArgsArrays: string[] = [];
              
              while ((argsMatch = argsPattern.exec(inputStr)) !== null) {
                const fullMatch = argsMatch[0];
                const innerArrays = fullMatch.match(/\[([^\]]*)\]/g) || [];
                innerArrays.forEach(arr => {
                  allArgsArrays.push(arr);
                });
              }
              
              if (allArgsArrays.length > 0) {
                allArgsArrays.forEach(argStr => {
                  const argContent = argStr.slice(1, -1).trim();
                  if (argContent === '') {
                    operationArgs.push([]);
                  } else {
                    try {
                      const parsed = JSON.parse(`[${argContent}]`);
                      operationArgs.push(parsed.map((a: any) => String(a)));
                    } catch {
                      const args: string[] = [];
                      argContent.split(',').forEach(arg => {
                        const trimmed = arg.trim();
                        if (trimmed) args.push(trimmed);
                      });
                      operationArgs.push(args);
                    }
                  }
                });
              }
            }
          } catch {}
          
          // Ensure operationArgs length matches operations length
          while (operationArgs.length < operations.length) {
            operationArgs.push([]);
          }
          
          // Parse expected outputs
          const expectedOutputs: string[] = [];
          try {
            const outputArray = JSON.parse(outputStr);
            if (Array.isArray(outputArray)) {
              expectedOutputs.push(...outputArray.map((o: any) => o === null ? 'null' : String(o)));
            }
          } catch {
            // Fallback: try to extract array manually
            const outputArrayMatch = outputStr.match(/\[(.*?)\]/);
            if (outputArrayMatch) {
              const outputContent = outputArrayMatch[1];
              outputContent.split(',').forEach(out => {
                const trimmed = out.trim();
                expectedOutputs.push(trimmed === 'null' ? 'null' : trimmed);
              });
            }
          }
          
          testCases.push({
            inputs: {},
            expectedOutput: outputStr,
            description: text.match(/Example\s+\d+:/i)?.[0] || '',
            operations,
            operationArgs,
            expectedOutputs,
          });
        } else {
          // Regular problem format
          // Parse inputs - format can be:
          // - Single line: param1 = value1, param2 = value2
          // - Multi-line: param1 = value1\nparam2 = value2
          // - Complex values: functions = [x => x + 1, x => x * x]
          const inputs: Record<string, string> = {};
          
          // Clean up input string - remove common description text that might leak in
          // Remove phrases like "and returns one integer as", "Given", etc.
          inputStr = inputStr
            .replace(/\s+and\s+returns?\s+[^=\n]+/gi, '')
            .replace(/^Given\s+/i, '')
            .replace(/\s+where\s+[^=\n]+/gi, '')
            .replace(/\s+return\s+[^=\n]+/gi, '')
            .trim();
          
          // Extract only lines that contain parameter assignments (param = value)
          const allLines = inputStr.split('\n');
          const validInputLines: string[] = [];
          
          for (let i = 0; i < allLines.length; i++) {
            const line = allLines[i].trim();
            
            // Skip empty lines
            if (!line) continue;
            
            // Skip lines that are clearly description (contain common description words)
            const isDescription = line.match(/^(and|returns?|given|where|the|a|an|is|are|will|should|one|integer|as)\s+/i);
            if (isDescription && !line.includes('=')) {
              continue;
            }
            
            // Look for parameter assignment pattern: param = value
            // Must start with a word character, then =, then have actual content
            const paramMatch = line.match(/^(\w+)\s*=\s*(.+)$/);
            if (paramMatch) {
              const paramName = paramMatch[1];
              const paramValue = paramMatch[2].trim();
              
              // Skip if the value is clearly description text
              if (paramValue.match(/^(and|returns?|given|where|the|a|an|is|are|will|should|one|integer|as)\s+/i)) {
                continue;
              }
              
              // Valid parameter assignment
              validInputLines.push(line);
            } else if (i > 0) {
              const prevLine = allLines[i - 1].trim();
              // Check if previous line was "param ="
              if (prevLine.match(/^\w+\s*=\s*$/) && !line.match(/^(and|returns?|given|where|the|a|an|is|are|will|should|one|integer|as)\s+/i)) {
                // Previous line was "param =", this line is the value
                validInputLines.push(line);
              }
            }
          }
          
          if (validInputLines.length > 0) {
            inputStr = validInputLines.join('\n');
          } else {
            // Fallback: keep only lines with =
            const linesWithEquals = inputStr.split('\n').filter(line => line.includes('='));
            if (linesWithEquals.length > 0) {
              inputStr = linesWithEquals.join('\n');
            }
          }
          
          // Split by lines first to handle multi-line inputs
          const inputLines = inputStr.split('\n').map(l => l.trim()).filter(l => l && l.length > 0);
          
          // Try to extract parameter-value pairs from each line
          for (let i = 0; i < inputLines.length; i++) {
            const line = inputLines[i];
            
            // Pattern 1: param = value (on same line)
            const paramMatch = line.match(/^(\w+)\s*=\s*(.+)$/);
            if (paramMatch) {
              const paramName = paramMatch[1].trim();
              let paramValue = paramMatch[2].trim();
              
              // Skip if value is clearly description text (starts with description words)
              if (paramValue.match(/^(and|returns?|given|where|the|a|an|is|are|will|should|one|integer|as)\s+/i)) {
                continue;
              }
              
              // Remove trailing commas if present
              paramValue = paramValue.replace(/,\s*$/, '').trim();
              
              // If value ends with =, it might continue on next line
              if (paramValue.endsWith('=') && i + 1 < inputLines.length) {
                const nextLineValue = inputLines[i + 1].trim();
                // Check if next line is also description
                if (!nextLineValue.match(/^(and|returns?|given|where|the|a|an|is|are|will|should|one|integer|as)\s+/i)) {
                  paramValue = nextLineValue;
                  i++; // Skip next line
                }
              }
              
              // Only add if value is valid (not description, not empty, not just =)
              if (paramValue && paramValue !== '=' && !paramValue.match(/^(and|returns?|given|where|the|a|an|is|are|will|should|one|integer|as)\s+/i)) {
                inputs[paramName] = paramValue;
              }
            } else {
              // Pattern 2: param = (on one line, value on next)
              const paramNameMatch = line.match(/^(\w+)\s*=\s*$/);
              if (paramNameMatch && i + 1 < inputLines.length) {
                const paramName = paramNameMatch[1].trim();
                const paramValue = inputLines[i + 1].trim();
                if (paramValue && !paramValue.includes('=')) {
                  inputs[paramName] = paramValue;
                  i++; // Skip next line
                }
              } else {
                // Pattern 3: Just a value (might be continuation of previous)
                // Check if previous line ended with =
                if (i > 0 && inputLines[i - 1].endsWith('=')) {
                  // This is a continuation, skip it (already handled)
                  continue;
                }
              }
            }
          }
          
          // If we still don't have inputs, try the original regex approach
          if (Object.keys(inputs).length === 0) {
            // Try to extract parameter-value pairs (handles single-line format)
            const paramPattern = /(\w+)\s*=\s*([^,\n]+(?:\[[^\]]*\][^,\n]*)?)/g;
            let match;
            
            while ((match = paramPattern.exec(inputStr)) !== null) {
              const paramName = match[1].trim();
              let paramValue = match[2].trim();
              
              // Clean up the value (remove trailing commas, etc.)
              paramValue = paramValue.replace(/,\s*$/, '').trim();
              if (paramValue && !inputs[paramName]) {
                inputs[paramName] = paramValue;
              }
            }
          }
          
          // If we still couldn't parse, try to extract from the full input string
          if (Object.keys(inputs).length === 0) {
            // Look for any assignment patterns in the full text
            const allMatches = inputStr.matchAll(/(\w+)\s*=\s*([^\n,]+(?:\[[^\]]*\][^\n,]*)?)/g);
            for (const match of allMatches) {
              const paramName = match[1].trim();
              let paramValue = match[2].trim();
              paramValue = paramValue.replace(/,\s*$/, '').trim();
              if (paramValue && !inputs[paramName]) {
                inputs[paramName] = paramValue;
              }
            }
          }
          
          // Last resort: try to extract any valid parameter assignments
          if (Object.keys(inputs).length === 0) {
            // Look for any pattern that looks like param = value
            const allParamMatches = inputStr.matchAll(/(\w+)\s*=\s*([^\n,]+(?:\[[^\]]*\][^\n,]*)?)/g);
            for (const match of allParamMatches) {
              const paramName = match[1].trim();
              let paramValue = match[2].trim();
              
              // Skip if value is clearly description
              if (paramValue.match(/^(and|returns?|given|where|the|a|an|is|are|will|should|one|integer|as)\s+/i)) {
                continue;
              }
              
              // Skip if param name is generic like "input"
              if (paramName.toLowerCase() === 'input' && paramValue.match(/^(and|returns?)/i)) {
                continue;
              }
              
              paramValue = paramValue.replace(/,\s*$/, '').trim();
              if (paramValue && paramValue.length > 0) {
                inputs[paramName] = paramValue;
              }
            }
          }
          
          // Final check: if we only have "input" with description text, try to find actual params
          if (Object.keys(inputs).length === 1 && inputs['input'] && inputs['input'].match(/^(and|returns?)/i)) {
            // Clear it and try again with more aggressive extraction
            const newInputs: Record<string, string> = {};
            // Look for any word = value pattern in the original inputStr
            const aggressiveMatch = inputStr.matchAll(/([a-zA-Z_][a-zA-Z0-9_]*)\s*=\s*([^\n]+?)(?=\n\s*[a-zA-Z_]+\s*=|$)/g);
            for (const match of aggressiveMatch) {
              const paramName = match[1].trim();
              let paramValue = match[2].trim();
              
              // Skip description text
              if (paramValue.match(/^(and|returns?|given|where|the|a|an|is|are|will|should|one|integer|as)\s+/i)) {
                continue;
              }
              
              paramValue = paramValue.replace(/,\s*$/, '').trim();
              if (paramValue && paramValue.length > 0 && paramName !== 'input') {
                newInputs[paramName] = paramValue;
              }
            }
            // Replace inputs if we found better ones
            if (Object.keys(newInputs).length > 0) {
              Object.keys(inputs).forEach(key => delete inputs[key]);
              Object.assign(inputs, newInputs);
            }
          }
          
          // Always create test case - if inputs are invalid, we'll handle it in execution
          // Clean up expected output (remove quotes if present)
          let cleanOutput = outputStr;
          if (cleanOutput.startsWith('"') && cleanOutput.endsWith('"')) {
            cleanOutput = cleanOutput.slice(1, -1);
          }
          
          testCases.push({
            inputs,
            expectedOutput: cleanOutput,
            description: text.match(/Example\s+\d+:/i)?.[0] || '',
          });
        }
      }
    }
  });
  
  return testCases;
}

// Extract function name from code template
export function extractFunctionName(code: string, language: string): { functionName: string | null; isClassMethod: boolean } {
  // Common patterns for different languages
  if (language === 'javascript' || language === 'typescript') {
    // Check for class method first (LeetCode pattern: class Solution { method() {} })
    const classMethodMatch = code.match(/class\s+\w+\s*\{[^}]*(\w+)\s*\(/);
    if (classMethodMatch) {
      return { functionName: classMethodMatch[1], isClassMethod: true };
    }
    
    // Check for standalone function
    const functionMatch = code.match(/(?:function\s+)?(\w+)\s*\(/);
    if (functionMatch) {
      return { functionName: functionMatch[1], isClassMethod: false };
    }
    
    // Check for arrow function or const assignment
    const arrowMatch = code.match(/(?:const|let|var)\s+(\w+)\s*=\s*(?:\([^)]*\)\s*=>|function)/);
    if (arrowMatch) {
      return { functionName: arrowMatch[1], isClassMethod: false };
    }
  } else if (language === 'python') {
    // Check for class method - find the first method definition in a class
    // Pattern: class X: ... def method_name(...)
    const classMatch = code.match(/class\s+(\w+)\s*[:\(]/);
    if (classMatch) {
      const className = classMatch[1];
      // Find the first method definition after the class declaration
      // Skip __init__ and other special methods, look for the main method
      const classStart = code.indexOf('class');
      const afterClass = code.substring(classStart);
      // Match def method_name( but exclude __init__, __str__, etc.
      const methodMatch = afterClass.match(/def\s+([a-zA-Z_][a-zA-Z0-9_]*)\s*\(/);
      if (methodMatch) {
        const methodName = methodMatch[1];
        // Skip special methods (they start with __)
        if (!methodName.startsWith('__')) {
          return { functionName: methodName, isClassMethod: true };
        }
        // If only __init__ found, try to find another method
        const allMethods = afterClass.matchAll(/def\s+([a-zA-Z_][a-zA-Z0-9_]*)\s*\(/g);
        for (const match of allMethods) {
          if (!match[1].startsWith('__')) {
            return { functionName: match[1], isClassMethod: true };
          }
        }
      }
    }
    
    // Check for standalone function
    const functionMatch = code.match(/def\s+([a-zA-Z_][a-zA-Z0-9_]*)\s*\(/);
    if (functionMatch) {
      return { functionName: functionMatch[1], isClassMethod: false };
    }
  } else if (language === 'java') {
    // Java usually has class Solution with method
    const classMethodMatch = code.match(/class\s+\w+\s*\{[^}]*\w+\s+(\w+)\s*\(/);
    if (classMethodMatch) {
      return { functionName: classMethodMatch[1], isClassMethod: true };
    }
  } else if (language === 'cpp' || language === 'c') {
    // C++ might have class or standalone function
    const classMethodMatch = code.match(/class\s+\w+\s*\{[^}]*\w+\s+(\w+)\s*\(/);
    if (classMethodMatch) {
      return { functionName: classMethodMatch[1], isClassMethod: true };
    }
    
    const functionMatch = code.match(/(?:\w+\s+)*(\w+)\s*\(/);
    if (functionMatch) {
      return { functionName: functionMatch[1], isClassMethod: false };
    }
  }
  
  return { functionName: null, isClassMethod: false };
}

// Execute JavaScript code with test inputs
export async function runJavaScriptTests(
  code: string,
  testCases: TestCase[],
  functionInfo: { functionName: string | null; isClassMethod: boolean }
): Promise<TestResult[]> {
  const results: TestResult[] = [];
  
  for (const testCase of testCases) {
    const startTime = performance.now();
    let actualOutput: string | null = null;
    let error: string | undefined;
    let passed = false;
    
    try {
      // Build function call with test inputs
      const inputValues = Object.values(testCase.inputs);
      
      let functionCall: string;
      if (functionInfo.isClassMethod && functionInfo.functionName) {
        // For class methods, instantiate and call
        functionCall = `(new Solution()).${functionInfo.functionName}(${inputValues.join(', ')})`;
      } else if (functionInfo.functionName) {
        functionCall = `${functionInfo.functionName}(${inputValues.join(', ')})`;
      } else {
        // Try to find any function in the code
        const anyFunctionMatch = code.match(/(\w+)\s*\([^)]*\)\s*\{/);
        if (anyFunctionMatch) {
          functionCall = `${anyFunctionMatch[1]}(${inputValues.join(', ')})`;
        } else {
          functionCall = 'null';
        }
      }
      
      const wrappedCode = `
        (function() {
          ${code}
          try {
            const result = ${functionCall};
            return typeof result === 'object' ? JSON.stringify(result) : String(result);
          } catch (e) {
            throw e;
          }
        })();
      `;
      
      try {
        const result = eval(wrappedCode);
        actualOutput = result !== undefined ? String(result) : 'undefined';
        
        // Normalize for comparison
        const normalizedActual = actualOutput.trim();
        const normalizedExpected = testCase.expectedOutput.trim();
        
        // Try JSON comparison for arrays/objects
        try {
          const actualJson = JSON.parse(normalizedActual);
          const expectedJson = JSON.parse(normalizedExpected);
          passed = JSON.stringify(actualJson) === JSON.stringify(expectedJson);
        } catch {
          // Fallback to string comparison
          passed = normalizedActual === normalizedExpected;
        }
      } catch (e: any) {
        error = e.message || 'Execution error';
      }
    } catch (e: any) {
      error = e.message || 'Test execution failed';
    }
    
    const runtime = performance.now() - startTime;
    
    results.push({
      testCase,
      actualOutput,
      passed,
      error,
      runtime: Math.round(runtime * 100) / 100,
    });
  }
  
  return results;
}

// Execute tests for Python using Piston API
async function runPythonTests(
  code: string,
  testCases: TestCase[],
  functionInfo: { functionName: string | null; isClassMethod: boolean }
): Promise<TestResult[]> {
  // Extract parameter names from code template for TreeNode/ListNode detection
  const paramNames = extractParameterNames(code);
  const results: TestResult[] = [];
  
  // Language mapping for Piston API
  const languageMap: { [key: string]: string } = {
    'python': 'python3',
    'java': 'java',
    'cpp': 'cpp',
    'c': 'c',
    'csharp': 'csharp',
    'go': 'go',
    'rust': 'rust',
    'php': 'php',
    'ruby': 'ruby',
    'swift': 'swift',
    'typescript': 'typescript',
  };

  const pistonLanguage = languageMap['python'] || 'python3';

  for (let testIndex = 0; testIndex < testCases.length; testIndex++) {
    const testCase = testCases[testIndex];
    const startTime = performance.now();
    let actualOutput: string | null = null;
    let error: string | undefined;
    let passed = false;

    // Add delay between requests to avoid rate limiting (200ms between requests)
    if (testIndex > 0) {
      await new Promise(resolve => setTimeout(resolve, 250));
    }

    try {
      let testCode: string;
      
      // Check if this is a design problem with sequential operations
      if (testCase.operations && testCase.operationArgs && testCase.expectedOutputs) {
        // Design problem: execute operations in sequence
        const className = code.match(/class\s+(\w+)/)?.[1] || 'Solution';
        const operations = testCase.operations;
        const operationArgs = testCase.operationArgs;
        const expectedOutputs = testCase.expectedOutputs;
        
        // Build test code that executes all operations
        testCode = `${code}\n\n# Test code\nimport json\nobj = ${className}()\nresults = []\n`;
        
        // Skip the first operation (usually the class name like "FreqStack")
        // The first operationArgs entry is for the constructor (usually empty [])
        // Add None for the constructor call result
        testCode += `results.append(None)\n`;
        
        for (let i = 1; i < operations.length; i++) {
          const op = operations[i];
          // operationArgs[0] is for the constructor, so operationArgs[i] is for operations[i]
          const args = operationArgs[i] || [];
          
          // Skip if operation is the class name (shouldn't happen, but safety check)
          if (op === className || op === '__init__') {
            testCode += `results.append(None)\n`;
            continue;
          }
          
          // Validate operation name (should be a valid Python identifier)
          if (!/^[a-zA-Z_][a-zA-Z0-9_]*$/.test(op)) {
            testCode += `results.append(None)\n`;
            continue;
          }
          
          if (args.length === 0) {
            // Method call with no arguments
            testCode += `result = obj.${op}()\n`;
          } else {
            // Method call with arguments
            const argsStr = args.map(arg => {
              const argStr = String(arg).trim();
              // Try to parse as number
              const num = Number(argStr);
              if (!isNaN(num) && argStr === String(num)) {
                return String(num);
              }
              // Try to parse as boolean
              if (argStr === 'true' || argStr === 'True') return 'True';
              if (argStr === 'false' || argStr === 'False') return 'False';
              // Try to parse as null/None
              if (argStr === 'null' || argStr === 'None') return 'None';
              // Otherwise, treat as string (but check if it's already a valid Python literal)
              try {
                // Try to evaluate as Python literal
                JSON.parse(argStr);
                return argStr; // It's a valid JSON value, use as-is
              } catch {
                // Escape and quote as string
                return `"${argStr.replace(/"/g, '\\"')}"`;
              }
            }).join(', ');
            testCode += `result = obj.${op}(${argsStr})\n`;
          }
          
          testCode += `results.append(result)\n`;
        }
        
        testCode += `print(json.dumps(results))`;
      } else {
        // Regular problem: single function/method call
        const inputValues = Object.values(testCase.inputs);
        
        if (functionInfo.isClassMethod && functionInfo.functionName) {
          // For class methods (like LeetCode's Solution class)
          // Extract class name - look for "class ClassName:" pattern
          const classMatch = code.match(/class\s+(\w+)\s*[:\(]/);
          let className = classMatch?.[1] || 'Solution';
          const methodName = functionInfo.functionName;
          
          // Debug logging
          console.log('🐍 Python test execution:', {
            className,
            methodName,
            functionInfo,
            codeSnippet: code.substring(0, 200)
          });
          
          // Validate className is reasonable (not a function name)
          if (!className || className.length < 2 || className === methodName) {
            console.error(`⚠️ Invalid className extracted: "${className}", using "Solution" instead`);
            className = 'Solution';
          }
          
          // Instantiate the class
          // Add typing imports if needed (LeetCode templates use List, Dict, etc.)
          const needsTyping = code.includes('List[') || code.includes('Dict[') || code.includes('Optional[') || code.includes('Tuple[');
          const typingImports = needsTyping ? 'from typing import List, Dict, Optional, Tuple\n' : '';
          
          // Check if code uses LeetCode classes (TreeNode, ListNode, etc.)
          const needsTreeNode = code.includes('TreeNode');
          const needsListNode = code.includes('ListNode');
          
          // Add LeetCode class definitions
          let leetcodeClasses = '';
          if (needsTreeNode) {
            leetcodeClasses += `# Definition for a binary tree node.\nclass TreeNode:\n    def __init__(self, val=0, left=None, right=None):\n        self.val = val\n        self.left = left\n        self.right = right\n\n`;
          }
          if (needsListNode) {
            leetcodeClasses += `# Definition for singly-linked list.\nclass ListNode:\n    def __init__(self, val=0, next=None):\n        self.val = val\n        self.next = next\n\n`;
          }
          
          // Final validation - ensure className is valid
          if (!className || className === 'exists' || className === methodName || className.length < 2) {
            console.error(`⚠️ Invalid className: "${className}", defaulting to "Solution"`);
            className = 'Solution';
          }
          
          testCode = `${typingImports}${leetcodeClasses}${code}\n\n# Test code\nimport json\nobj = ${className}()\n`;
          
          // Debug: log the generated test code snippet
          console.log('📝 Generated test code snippet:', testCode.substring(testCode.length - 100));
          
          // Single method call
          if (inputValues.length === 0) {
            testCode += `result = obj.${methodName}()\n`;
          } else {
            // Parse input values correctly (handle strings, arrays, TreeNode arrays, etc.)
            const parsedInputs = inputValues.map((val, paramIdx) => {
              try {
                // Try to parse as JSON first
                const parsed = JSON.parse(val);
                
                // Check if this parameter is a TreeNode (usually first param named 'root')
                // Get param name from test case inputs keys if available, otherwise use index
                const inputKeys = Object.keys(testCase.inputs);
                const paramName = inputKeys[paramIdx] || paramNames[paramIdx] || `param${paramIdx + 1}`;
                if (needsTreeNode && (paramName === 'root' || paramName.toLowerCase().includes('node'))) {
                  // This is likely a TreeNode - convert array to TreeNode
                  if (Array.isArray(parsed)) {
                    return `build_tree(${JSON.stringify(JSON.stringify(parsed))})`;
                  }
                }
                
                // Check if this parameter is a ListNode
                if (needsListNode && (paramName === 'head' || paramName.toLowerCase().includes('list'))) {
                  // This is likely a ListNode - convert array to ListNode
                  if (Array.isArray(parsed)) {
                    return `build_list(${JSON.stringify(JSON.stringify(parsed))})`;
                  }
                }
                
                // If it's a string, quote it for Python
                if (typeof parsed === 'string') {
                  return JSON.stringify(parsed);
                }
                // For arrays/objects, convert to Python representation using json.loads
                if (Array.isArray(parsed) || typeof parsed === 'object') {
                  return `json.loads(${JSON.stringify(JSON.stringify(parsed))})`;
                }
                // For numbers/booleans, use as-is
                return String(parsed);
              } catch {
                // Not valid JSON, treat as raw string
                if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
                  const unquoted = val.slice(1, -1);
                  return JSON.stringify(unquoted);
                }
                return JSON.stringify(val);
              }
            });
            
            // Add helper functions for building TreeNode/ListNode from arrays
            if (needsTreeNode) {
              testCode += `# Helper function to build TreeNode from array\n`;
              testCode += `def build_tree(arr_str):\n`;
              testCode += `    arr = json.loads(arr_str)\n`;
              testCode += `    if not arr or len(arr) == 0:\n`;
              testCode += `        return None\n`;
              testCode += `    root = TreeNode(arr[0])\n`;
              testCode += `    queue = [root]\n`;
              testCode += `    i = 1\n`;
              testCode += `    while queue and i < len(arr):\n`;
              testCode += `        node = queue.pop(0)\n`;
              testCode += `        if i < len(arr) and arr[i] is not None:\n`;
              testCode += `            node.left = TreeNode(arr[i])\n`;
              testCode += `            queue.append(node.left)\n`;
              testCode += `        i += 1\n`;
              testCode += `        if i < len(arr) and arr[i] is not None:\n`;
              testCode += `            node.right = TreeNode(arr[i])\n`;
              testCode += `            queue.append(node.right)\n`;
              testCode += `        i += 1\n`;
              testCode += `    return root\n\n`;
            }
            
            if (needsListNode) {
              testCode += `# Helper function to build ListNode from array\n`;
              testCode += `def build_list(arr_str):\n`;
              testCode += `    arr = json.loads(arr_str)\n`;
              testCode += `    if not arr or len(arr) == 0:\n`;
              testCode += `        return None\n`;
              testCode += `    head = ListNode(arr[0])\n`;
              testCode += `    current = head\n`;
              testCode += `    for val in arr[1:]:\n`;
              testCode += `        current.next = ListNode(val)\n`;
              testCode += `        current = current.next\n`;
              testCode += `    return head\n\n`;
            }
            
            testCode += `result = obj.${methodName}(${parsedInputs.join(', ')})\n`;
          }
          
          // Print result - handle TreeNode/ListNode by converting to array
          if (needsTreeNode || needsListNode) {
            testCode += `# Helper to convert TreeNode to array\n`;
            if (needsTreeNode) {
              testCode += `def tree_to_array(root):\n`;
              testCode += `    if not root:\n`;
              testCode += `        return []\n`;
              testCode += `    result = []\n`;
              testCode += `    queue = [root]\n`;
              testCode += `    while queue:\n`;
              testCode += `        node = queue.pop(0)\n`;
              testCode += `        if node:\n`;
              testCode += `            result.append(node.val)\n`;
              testCode += `            queue.append(node.left)\n`;
              testCode += `            queue.append(node.right)\n`;
              testCode += `        else:\n`;
              testCode += `            result.append(None)\n`;
              testCode += `    # Remove trailing None values\n`;
              testCode += `    while result and result[-1] is None:\n`;
              testCode += `        result.pop()\n`;
              testCode += `    return result\n\n`;
            }
            if (needsListNode) {
              testCode += `def list_to_array(head):\n`;
              testCode += `    result = []\n`;
              testCode += `    current = head\n`;
              testCode += `    while current:\n`;
              testCode += `        result.append(current.val)\n`;
              testCode += `        current = current.next\n`;
              testCode += `    return result\n\n`;
            }
            testCode += `if result is None:\n`;
            testCode += `    print("[]")\n`;
            testCode += `elif isinstance(result, TreeNode):\n`;
            testCode += `    print(json.dumps(tree_to_array(result)))\n`;
            testCode += `elif isinstance(result, ListNode):\n`;
            testCode += `    print(json.dumps(list_to_array(result)))\n`;
            testCode += `elif isinstance(result, str):\n`;
            testCode += `    print(result)\n`;
            testCode += `else:\n`;
            testCode += `    print(json.dumps(result) if isinstance(result, (list, dict)) else result)`;
          } else {
            // Print result - strings print without quotes, other types use json.dumps
            testCode += `if isinstance(result, str):\n    print(result)\nelse:\n    print(json.dumps(result) if isinstance(result, (list, dict)) else result)`;
          }
        } else if (functionInfo.functionName) {
          // Standalone function
          const needsTyping = code.includes('List[') || code.includes('Dict[') || code.includes('Optional[') || code.includes('Tuple[');
          const typingImports = needsTyping ? 'from typing import List, Dict, Optional, Tuple\n' : '';
          testCode = `${typingImports}${code}\n\n# Test code\nresult = ${functionInfo.functionName}(${inputValues.join(', ')})\nprint(result)`;
        } else {
          // Try to find any function
          const functionMatch = code.match(/def\s+(\w+)\s*\(/);
          if (functionMatch) {
            const needsTyping = code.includes('List[') || code.includes('Dict[') || code.includes('Optional[') || code.includes('Tuple[');
            const typingImports = needsTyping ? 'from typing import List, Dict, Optional, Tuple\n' : '';
            testCode = `${typingImports}${code}\n\n# Test code\nresult = ${functionMatch[1]}(${inputValues.join(', ')})\nprint(result)`;
          } else {
            throw new Error('Could not find function to test');
          }
        }
      }

      // Execute using Piston API
      const response = await fetch('https://emkc.org/api/v2/piston/execute', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          language: pistonLanguage,
          version: '*',
          files: [
            {
              content: testCode,
            },
          ],
        }),
      });

      const data = await response.json();
      
      if (data.run) {
        if (data.run.stderr) {
          error = data.run.stderr;
        } else if (data.run.stdout) {
          actualOutput = data.run.stdout.trim();
        } else if (data.run.output) {
          actualOutput = data.run.output.trim();
        }
        
        // Compare outputs
        if (!error && actualOutput !== null) {
          if (testCase.expectedOutputs) {
            // Design problem: compare output arrays
            try {
              const actualJson = JSON.parse(actualOutput);
              if (Array.isArray(actualJson)) {
                // Compare each output
                const actualOutputs = actualJson.map((o: any) => o === null ? 'null' : String(o));
                const expectedOutputs = testCase.expectedOutputs;
                
                if (actualOutputs.length === expectedOutputs.length) {
                  passed = actualOutputs.every((actual: string, idx: number) => {
                    const expected = expectedOutputs[idx];
                    // Handle null comparison
                    if (actual === 'null' && expected === 'null') return true;
                    if (actual === 'null' || expected === 'null') return false;
                    return actual === expected;
                  });
                  
                  // Format output for display
                  actualOutput = JSON.stringify(actualOutputs);
                } else {
                  passed = false;
                }
              } else {
                passed = false;
              }
            } catch {
              // Fallback: string comparison
              passed = false;
            }
          } else if (testCase.expectedOutput !== null && testCase.expectedOutput !== '') {
            // Regular problem: single output comparison
            let normalizedActual = actualOutput.trim();
            let normalizedExpected = testCase.expectedOutput.trim();
            
            // Remove quotes from expected output if present (Python prints strings without quotes)
            if (normalizedExpected.startsWith('"') && normalizedExpected.endsWith('"')) {
              normalizedExpected = normalizedExpected.slice(1, -1);
            }
            if (normalizedExpected.startsWith("'") && normalizedExpected.endsWith("'")) {
              normalizedExpected = normalizedExpected.slice(1, -1);
            }
            
            // Normalize Python booleans (True/False) to lowercase (true/false) for comparison
            if (normalizedActual === 'True' && normalizedExpected === 'true') {
              normalizedActual = 'true';
            } else if (normalizedActual === 'False' && normalizedExpected === 'false') {
              normalizedActual = 'false';
            }
            
            // Debug logging for comparison
            console.log('🔍 Python test comparison:', {
              actualOutput: normalizedActual,
              expectedOutput: normalizedExpected,
              actualLength: normalizedActual.length,
              expectedLength: normalizedExpected.length,
              areEqual: normalizedActual === normalizedExpected,
              testCaseInputs: testCase.inputs
            });
            
            // Try JSON comparison for arrays/objects
            try {
              const actualJson = JSON.parse(normalizedActual);
              const expectedJson = JSON.parse(normalizedExpected);
              passed = JSON.stringify(actualJson) === JSON.stringify(expectedJson);
            } catch {
              // Fallback to string comparison (for strings, numbers, booleans)
              // Handle boolean case-insensitive comparison
              if ((normalizedActual.toLowerCase() === 'true' && normalizedExpected.toLowerCase() === 'true') ||
                  (normalizedActual.toLowerCase() === 'false' && normalizedExpected.toLowerCase() === 'false')) {
                passed = true;
              } else {
                // For strings, do direct comparison
                passed = normalizedActual === normalizedExpected;
              }
            }
          } else {
            // No expected output to compare against
            passed = false;
          }
        }
      } else {
        error = data.message || 'Failed to execute code';
      }
    } catch (e: any) {
      error = e.message || 'Test execution failed';
    }

    const runtime = performance.now() - startTime;

    results.push({
      testCase,
      actualOutput,
      passed,
      error,
      runtime: Math.round(runtime * 100) / 100,
    });
  }

  return results;
}

// Execute tests for other languages using Piston API
async function runOtherLanguageTests(
  code: string,
  language: string,
  testCases: TestCase[],
  functionInfo: { functionName: string | null; isClassMethod: boolean }
): Promise<TestResult[]> {
  const results: TestResult[] = [];
  
  // Language mapping for Piston API
  const languageMap: { [key: string]: string } = {
    'python': 'python3',
    'java': 'java',
    'cpp': 'cpp',
    'c': 'c',
    'csharp': 'csharp',
    'go': 'go',
    'rust': 'rust',
    'php': 'php',
    'ruby': 'ruby',
    'swift': 'swift',
    'typescript': 'typescript',
  };

  const pistonLanguage = languageMap[language] || language;

  for (const testCase of testCases) {
    const startTime = performance.now();
    let actualOutput: string | null = null;
    let error: string | undefined;
    let passed = false;

    try {
      // Build test code based on language
      const inputValues = Object.values(testCase.inputs);
      let testCode: string;

      if (language === 'java') {
        // Java: usually has a Solution class
        if (functionInfo.isClassMethod && functionInfo.functionName) {
          const className = code.match(/class\s+(\w+)/)?.[1] || 'Solution';
          testCode = `${code}\n\npublic class Main {\n    public static void main(String[] args) {\n        ${className} obj = new ${className}();\n        Object result = obj.${functionInfo.functionName}(${inputValues.join(', ')});\n        System.out.println(result);\n    }\n}`;
        } else {
          testCode = `${code}\n\npublic class Main {\n    public static void main(String[] args) {\n        Object result = ${functionInfo.functionName}(${inputValues.join(', ')});\n        System.out.println(result);\n    }\n}`;
        }
      } else if (language === 'cpp' || language === 'c') {
        // C++/C: similar to Java
        if (functionInfo.isClassMethod && functionInfo.functionName) {
          const className = code.match(/class\s+(\w+)/)?.[1] || 'Solution';
          testCode = `${code}\n\n#include <iostream>\n#include <vector>\nusing namespace std;\n\nint main() {\n    ${className} obj;\n    auto result = obj.${functionInfo.functionName}(${inputValues.join(', ')});\n    cout << result << endl;\n    return 0;\n}`;
        } else {
          testCode = `${code}\n\n#include <iostream>\n#include <vector>\nusing namespace std;\n\nint main() {\n    auto result = ${functionInfo.functionName}(${inputValues.join(', ')});\n    cout << result << endl;\n    return 0;\n}`;
        }
      } else {
        // For other languages, try a simple approach
        if (functionInfo.functionName) {
          testCode = `${code}\n\n// Test\nresult = ${functionInfo.functionName}(${inputValues.join(', ')})\nprint(result)`;
        } else {
          throw new Error('Could not find function to test');
        }
      }

      // Execute using Piston API
      const response = await fetch('https://emkc.org/api/v2/piston/execute', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          language: pistonLanguage,
          version: '*',
          files: [
            {
              content: testCode,
            },
          ],
        }),
      });

      const data = await response.json();
      
      if (data.run) {
        if (data.run.stderr) {
          error = data.run.stderr;
        } else if (data.run.stdout) {
          actualOutput = data.run.stdout.trim();
        } else if (data.run.output) {
          actualOutput = data.run.output.trim();
        }
        
        // Compare outputs
        if (!error && actualOutput !== null && testCase.expectedOutput !== null) {
          const normalizedActual = actualOutput.trim();
          const normalizedExpected = testCase.expectedOutput.trim();
          
          // Try JSON comparison for arrays/objects
          try {
            const actualJson = JSON.parse(normalizedActual);
            const expectedJson = JSON.parse(normalizedExpected);
            passed = JSON.stringify(actualJson) === JSON.stringify(expectedJson);
          } catch {
            // Fallback to string comparison
            passed = normalizedActual === normalizedExpected;
          }
        }
      } else {
        error = data.message || 'Failed to execute code';
      }
    } catch (e: any) {
      error = e.message || 'Test execution failed';
    }

    const runtime = performance.now() - startTime;

    results.push({
      testCase,
      actualOutput,
      passed,
      error,
      runtime: Math.round(runtime * 100) / 100,
    });
  }

  return results;
}

// Main test runner function
export async function runTests(
  code: string,
  language: string,
  testCases: TestCase[]
): Promise<TestResult[]> {
  if (language === 'javascript') {
    const functionInfo = extractFunctionName(code, language);
    return await runJavaScriptTests(code, testCases, functionInfo);
  } else if (language === 'python') {
    const functionInfo = extractFunctionName(code, language);
    return await runPythonTests(code, testCases, functionInfo);
  } else {
    // For other languages, use Piston API
    const functionInfo = extractFunctionName(code, language);
    return await runOtherLanguageTests(code, language, testCases, functionInfo);
  }
}
