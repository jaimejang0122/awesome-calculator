function assertNumberOperands(a, b) {
  if (typeof a !== 'number' || typeof b !== 'number') {
    throw new TypeError('Both operands must be numbers.');
  }
}

class Calculator {
  add(a, b) {
    assertNumberOperands(a, b);
    return a + b;
  }

  subtract(a, b) {
    assertNumberOperands(a, b);
    return a - b;
  }

  multiply(a, b) {
    assertNumberOperands(a, b);
    return a * b;
  }

  divide(a, b) {
    assertNumberOperands(a, b);
    if (b === 0) {
      throw new Error('Division by zero');
    }

    return a / b;
  }

  power(a, b) {
    assertNumberOperands(a, b);
    return a ** b;
  }
}

module.exports = Calculator;