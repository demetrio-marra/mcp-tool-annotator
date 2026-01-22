// Test code to be executed in sandbox
console.log('Starting test...');

// Test data processing
const numbers = [10, 20, 30, 40, 50];
const sum = numbers.reduce((a, b) => a + b, 0);
const average = sum / numbers.length;

console.log('Numbers:', numbers);
console.log('Sum:', sum);
console.log('Average:', average);

// Test object creation
const result = {
  timestamp: new Date().toISOString(),
  calculations: {
    sum: sum,
    average: average,
    max: Math.max(...numbers),
    min: Math.min(...numbers)
  },
  metadata: {
    count: numbers.length,
    type: 'statistical_analysis'
  }
};

console.log('Final result:', JSON.stringify(result, null, 2));

return result;
