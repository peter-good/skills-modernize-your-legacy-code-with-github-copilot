'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');
const { Readable, Writable } = require('node:stream');

const {
  MAX_BALANCE_CENTS,
  createAccountStore,
  parseAmount,
  formatMoney,
  creditAccount,
  debitAccount,
  runAccountingApp,
} = require('./index');

async function runApp(...lines) {
  const input = Readable.from(lines.map((line) => `${line}\n`));
  let renderedOutput = '';
  const output = new Writable({
    write(chunk, encoding, callback) {
      renderedOutput += chunk.toString();
      callback();
    },
  });

  await runAccountingApp({ input, output });
  return renderedOutput;
}

test('parses valid non-negative monetary values as exact cents', () => {
  assert.equal(parseAmount('250'), 25_000);
  assert.equal(parseAmount('250.5'), 25_050);
  assert.equal(parseAmount('250.05'), 25_005);
  assert.equal(parseAmount('999999.99'), MAX_BALANCE_CENTS);
});

test('rejects malformed or out-of-range monetary input', () => {
  for (const input of ['-1.00', '1.001', '1000000.00', 'abc', '']) {
    assert.equal(parseAmount(input), null);
  }
});

test('credits add exact cents without floating-point rounding', () => {
  const store = createAccountStore(10);

  assert.equal(creditAccount(store, 1), 11);
  assert.equal(formatMoney(store.readBalance()), '0.11');
});

test('credit exceeding the supported balance leaves the balance unchanged', () => {
  const store = createAccountStore(MAX_BALANCE_CENTS);

  assert.throws(() => creditAccount(store, 1), RangeError);
  assert.equal(store.readBalance(), MAX_BALANCE_CENTS);
});

test('debit at the balance is allowed and debit beyond it is rejected without mutation', () => {
  const store = createAccountStore(100);

  assert.equal(debitAccount(store, 100), true);
  assert.equal(store.readBalance(), 0);
  assert.equal(debitAccount(store, 1), false);
  assert.equal(store.readBalance(), 0);
});

test('runs the menu flow with piped input and preserves transaction state', async () => {
  const renderedOutput = await runApp('1', '2', '10.25', '1', '3', '1005.00', '1', '4');

  assert.match(renderedOutput, /Current balance: 1000\.00/);
  assert.match(renderedOutput, /Amount credited\. New balance: 1010\.25/);
  assert.match(renderedOutput, /Amount debited\. New balance: 5\.25/);
  assert.match(renderedOutput, /Exiting the program\. Goodbye!/);
});

test('[TC-001] starts and displays all menu options and the prompt', async () => {
  const output = await runApp('4');

  for (const menuText of [
    'Account Management System',
    '1. View Balance',
    '2. Credit Account',
    '3. Debit Account',
    '4. Exit',
    'Enter your choice (1-4): ',
  ]) {
    assert.ok(output.includes(menuText), `Expected startup output to include "${menuText}"`);
  }
});

test('[TC-002] displays the initial balance', async () => {
  const output = await runApp('1', '4');

  assert.match(output, /Current balance: 1000\.00/);
});

test('[TC-003] exits with the goodbye message', async () => {
  const output = await runApp('4');

  assert.match(output, /Exiting the program\. Goodbye!/);
});

test('[TC-004] rejects an out-of-range menu choice and returns to the menu', async () => {
  const output = await runApp('5', '4');

  assert.match(output, /Invalid choice, please select 1-4\./);
  assert.equal((output.match(/Enter your choice \(1-4\): /g) ?? []).length, 2);
});

test('[TC-005] repeated balance views do not change the balance', async () => {
  const output = await runApp('1', '1', '4');

  assert.equal((output.match(/Current balance: 1000\.00/g) ?? []).length, 2);
});

test('[TC-006] credits a positive amount', async () => {
  const output = await runApp('2', '250.00', '4');

  assert.match(output, /Amount credited\. New balance: 1250\.00/);
});

test('[TC-007] retains a credit for subsequent balance views', async () => {
  const output = await runApp('2', '250.00', '1', '4');

  assert.match(output, /Amount credited\. New balance: 1250\.00/);
  assert.match(output, /Current balance: 1250\.00/);
});

test('[TC-008] accepts a zero credit without changing the balance', async () => {
  const output = await runApp('2', '0.00', '4');

  assert.match(output, /Amount credited\. New balance: 1000\.00/);
});

test('[TC-009] debits an amount less than the balance', async () => {
  const output = await runApp('3', '250.00', '4');

  assert.match(output, /Amount debited\. New balance: 750\.00/);
});

test('[TC-010] allows a debit equal to the balance', async () => {
  const output = await runApp('3', '1000.00', '4');

  assert.match(output, /Amount debited\. New balance: 0\.00/);
});

test('[TC-011] rejects a debit greater than the balance', async () => {
  const output = await runApp('3', '1000.01', '4');

  assert.match(output, /Insufficient funds for this debit\./);
});

test('[TC-012] leaves the balance unchanged after an insufficient debit', async () => {
  const output = await runApp('3', '1000.01', '1', '4');

  assert.match(output, /Insufficient funds for this debit\./);
  assert.match(output, /Current balance: 1000\.00/);
});

test('[TC-013] accepts a zero debit without changing the balance', async () => {
  const output = await runApp('3', '0.00', '4');

  assert.match(output, /Amount debited\. New balance: 1000\.00/);
});

test('[TC-014] applies a debit after a credit', async () => {
  const output = await runApp('2', '250.00', '3', '500.00', '1', '4');

  assert.match(output, /Current balance: 750\.00/);
});

test('[TC-015] prevents a debit below zero after the balance reaches zero', async () => {
  const output = await runApp('3', '1000.00', '3', '0.01', '1', '4');

  assert.match(output, /Amount debited\. New balance: 0\.00/);
  assert.match(output, /Insufficient funds for this debit\./);
  assert.match(output, /Current balance: 0\.00/);
});

test('[TC-016] rejects a credit that would exceed the six-digit balance range', () => {
  const store = createAccountStore(99_999_900);

  assert.throws(() => creditAccount(store, 100), /maximum supported balance/);
  assert.equal(store.readBalance(), 99_999_900);
});

test('[TC-017] keeps balances within the supported two-decimal numeric format', () => {
  const store = createAccountStore(MAX_BALANCE_CENTS - 1);

  assert.equal(creditAccount(store, 1), MAX_BALANCE_CENTS);
  assert.equal(formatMoney(store.readBalance()), '999999.99');
  assert.equal(debitAccount(store, 1), true);
  assert.equal(formatMoney(store.readBalance()), '999999.98');
});

test('[TC-018] starts with the initial balance in a new application process', async () => {
  const firstProcessOutput = await runApp('2', '250.00', '4');
  const secondProcessOutput = await runApp('1', '4');

  assert.match(firstProcessOutput, /Amount credited\. New balance: 1250\.00/);
  assert.match(secondProcessOutput, /Current balance: 1000\.00/);
});

test('[TC-019] returns to the menu after each completed operation', async () => {
  const output = await runApp('1', '2', '10.00', '3', '5.00', '4');

  assert.equal((output.match(/Enter your choice \(1-4\): /g) ?? []).length, 4);
  assert.match(output, /Amount credited\. New balance: 1010\.00/);
  assert.match(output, /Amount debited\. New balance: 1005\.00/);
});

test('[TC-020] invalid menu choices do not alter the account balance', async () => {
  const output = await runApp('5', '1', '4');

  assert.match(output, /Invalid choice, please select 1-4\./);
  assert.match(output, /Current balance: 1000\.00/);
});

test('[TC-021] malformed credit and debit amounts are rejected without changing the balance', async () => {
  const output = await runApp('2', '1.001', '1', '3', '-2.00', '1', '4');

  assert.equal((output.match(/Invalid amount\./g) ?? []).length, 2);
  assert.equal((output.match(/Current balance: 1000\.00/g) ?? []).length, 2);
});

test('[TC-022] non-numeric menu input is rejected without terminating the application', async () => {
  const output = await runApp('x', '1', '4');

  assert.match(output, /Invalid choice, please select 1-4\./);
  assert.match(output, /Current balance: 1000\.00/);
  assert.match(output, /Exiting the program\. Goodbye!/);
});
