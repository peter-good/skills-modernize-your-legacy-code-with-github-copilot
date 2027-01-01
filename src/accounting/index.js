'use strict';

const readline = require('node:readline/promises');

const INITIAL_BALANCE_CENTS = 100_000;
const MAX_BALANCE_CENTS = 99_999_999;

function assertValidCents(amountCents) {
  if (!Number.isSafeInteger(amountCents) || amountCents < 0 || amountCents > MAX_BALANCE_CENTS) {
    throw new RangeError('Amount must be between 0.00 and 999999.99.');
  }
}

function createAccountStore(initialBalanceCents = INITIAL_BALANCE_CENTS) {
  assertValidCents(initialBalanceCents);
  let balanceCents = initialBalanceCents;

  return {
    readBalance() {
      return balanceCents;
    },
    writeBalance(newBalanceCents) {
      assertValidCents(newBalanceCents);
      balanceCents = newBalanceCents;
    },
  };
}

function parseAmount(input) {
  const value = input.trim();
  if (!/^\d{1,6}(?:\.\d{1,2})?$/.test(value)) {
    return null;
  }

  const [wholeUnits, fractionalUnits = ''] = value.split('.');
  const cents = Number(wholeUnits) * 100 + Number(fractionalUnits.padEnd(2, '0'));
  return cents <= MAX_BALANCE_CENTS ? cents : null;
}

function formatMoney(amountCents) {
  assertValidCents(amountCents);
  const wholeUnits = Math.floor(amountCents / 100);
  const fractionalUnits = String(amountCents % 100).padStart(2, '0');
  return `${wholeUnits}.${fractionalUnits}`;
}

function creditAccount(store, amountCents) {
  assertValidCents(amountCents);
  const newBalanceCents = store.readBalance() + amountCents;
  if (newBalanceCents > MAX_BALANCE_CENTS) {
    throw new RangeError('Credit would exceed the maximum supported balance of 999999.99.');
  }

  store.writeBalance(newBalanceCents);
  return newBalanceCents;
}

function debitAccount(store, amountCents) {
  assertValidCents(amountCents);
  const currentBalanceCents = store.readBalance();
  if (currentBalanceCents < amountCents) {
    return false;
  }

  store.writeBalance(currentBalanceCents - amountCents);
  return true;
}

async function runAccountingApp({ input = process.stdin, output = process.stdout } = {}) {
  const terminal = readline.createInterface({ input, crlfDelay: Infinity });
  const inputLines = terminal[Symbol.asyncIterator]();
  const store = createAccountStore();
  let continueRunning = true;

  async function prompt(question) {
    output.write(question);
    const result = await inputLines.next();
    return result.done ? null : result.value;
  }

  try {
    while (continueRunning) {
      output.write('--------------------------------\n');
      output.write('Account Management System\n');
      output.write('1. View Balance\n');
      output.write('2. Credit Account\n');
      output.write('3. Debit Account\n');
      output.write('4. Exit\n');
      output.write('--------------------------------\n');

      const inputChoice = await prompt('Enter your choice (1-4): ');
      if (inputChoice === null) {
        continueRunning = false;
        break;
      }
      const choice = inputChoice.trim();

      switch (choice) {
        case '1':
          output.write(`Current balance: ${formatMoney(store.readBalance())}\n`);
          break;
        case '2':
        case '3': {
          const operation = choice === '2' ? 'credit' : 'debit';
          const inputAmount = await prompt(`Enter ${operation} amount: `);
          if (inputAmount === null) {
            continueRunning = false;
            break;
          }
          const amountCents = parseAmount(inputAmount);

          if (amountCents === null) {
            output.write('Invalid amount. Enter a non-negative amount with up to 6 digits and 2 decimal places.\n');
            break;
          }

          if (operation === 'credit') {
            try {
              const balanceCents = creditAccount(store, amountCents);
              output.write(`Amount credited. New balance: ${formatMoney(balanceCents)}\n`);
            } catch (error) {
              if (!(error instanceof RangeError)) {
                throw error;
              }
              output.write(`${error.message}\n`);
            }
          } else if (debitAccount(store, amountCents)) {
            output.write(`Amount debited. New balance: ${formatMoney(store.readBalance())}\n`);
          } else {
            output.write('Insufficient funds for this debit.\n');
          }
          break;
        }
        case '4':
          continueRunning = false;
          break;
        default:
          output.write('Invalid choice, please select 1-4.\n');
      }
    }

    output.write('Exiting the program. Goodbye!\n');
  } finally {
    terminal.close();
  }
}

if (require.main === module) {
  runAccountingApp();
}

module.exports = {
  MAX_BALANCE_CENTS,
  INITIAL_BALANCE_CENTS,
  createAccountStore,
  parseAmount,
  formatMoney,
  creditAccount,
  debitAccount,
  runAccountingApp,
};
