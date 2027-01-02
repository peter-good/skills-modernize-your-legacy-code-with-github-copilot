# COBOL Account Management Documentation

This document describes the COBOL programs in `src/cobol/`. Together they implement a simple interactive account-management system for a student account balance.

## System overview

The application uses three COBOL programs:

```text
MainProgram -> Operations -> DataProgram
```

- `main.cob` presents the menu and dispatches operations.
- `operations.cob` validates and performs account transactions.
- `data.cob` holds the current account balance and supports reading or writing it.

The balance is stored in memory while the COBOL programs are running. It is not written to a database or external file, so the balance resets to its initial value when the application restarts.

## COBOL file reference

### `src/cobol/main.cob`

**Program:** `MainProgram`

Purpose: Provide the command-line entry point and menu loop for account management.

Key functions:

- Displays the account-management menu.
- Accepts a single-digit menu choice.
- Calls `Operations` with the operation code selected by the user.
- Repeatedly displays the menu until the user chooses to exit.
- Displays an error when a menu choice is outside the supported range.

Menu mappings:

| Choice | Operation passed to `Operations` |
| --- | --- |
| `1` | `TOTAL ` |
| `2` | `CREDIT` |
| `3` | `DEBIT ` |
| `4` | Exit |
| Other | Invalid choice |

### `src/cobol/operations.cob`

**Program:** `Operations`

Purpose: Implement the account operations and communicate with `DataProgram`. The program checks available funds before debiting, but does not otherwise validate entered amounts.

Key functions:

- **View balance (`TOTAL `):** Reads the balance from `DataProgram` and displays it.
- **Credit account (`CREDIT`):** Prompts for an amount, reads the current balance, adds the amount, writes the new balance, and displays it.
- **Debit account (`DEBIT `):** Prompts for an amount, reads the current balance, and subtracts the amount only when sufficient funds are available.
- **Insufficient-funds handling:** Displays `Insufficient funds for this debit.` and leaves the stored balance unchanged when a debit exceeds the balance.

Amounts and balances use `PIC 9(6)V99`, which provides six digits before the decimal point and two digits after it.

### `src/cobol/data.cob`

**Program:** `DataProgram`

Purpose: Store the current student account balance and expose simple read/write operations.

Key data:

- `STORAGE-BALANCE`: `PIC 9(6)V99`, initialized to `1000.00`.
- `PASSED-OPERATION`: either `READ` or `WRITE`.
- `BALANCE`: the caller's in-memory balance field.

Key functions:

- **Read:** Copies `STORAGE-BALANCE` into `BALANCE`.
- **Write:** Copies `BALANCE` into `STORAGE-BALANCE`.

The initial balance is the in-memory starting value for each application run.

## Student account business rules

The COBOL implementation defines the following observed rules:

1. A student account starts with a balance of `1000.00`.
2. The balance can be viewed at any time from the main menu.
3. A credit amount is added directly to the current balance.
4. A debit is allowed only if the current balance is greater than or equal to the debit amount.
5. A rejected debit does not change the stored balance.
6. There is no overdraft allowance or negative-balance handling.
7. There is no interest, fee, account identifier, student identifier, or transaction history in the current implementation.
8. Credit and debit amounts use `PIC 9(6)V99`. The program does not explicitly validate entered amounts or prevent a credit from exceeding the field's capacity; malformed input behavior depends on the COBOL runtime.

## Operation flow

### Viewing the balance

1. `MainProgram` passes `TOTAL ` to `Operations`.
2. `Operations` calls `DataProgram` with `READ`.
3. `DataProgram` copies `STORAGE-BALANCE` to `FINAL-BALANCE`.
4. `Operations` displays the current balance.

### Crediting the account

1. `Operations` prompts for and accepts a credit amount.
2. It reads the current balance.
3. It adds the amount to the balance.
4. It calls `DataProgram` with `WRITE` to save the new balance.

### Debiting the account

1. `Operations` prompts for and accepts a debit amount.
2. It reads the current balance.
3. If funds are sufficient, it subtracts the amount and writes the new balance.
4. Otherwise, it displays an insufficient-funds message and makes no write.

## Known implementation constraints

- The account data is process-local and is lost when the application exits.
- The menu accepts a numeric `USER-CHOICE` with `PIC 9`; entry such as a non-numeric value may not follow the normal menu-validation path.
- Operation names are fixed-width six-character values, with trailing spaces used by `TOTAL ` and `DEBIT `.
- The code has no persistent audit trail or record of individual student transactions.
- The code does not identify students, so this documentation describes the single in-memory account represented by the system.

## Account management sequence diagram

```mermaid
sequenceDiagram
    actor User
    participant Main as MainProgram
    participant Operations
    participant Data as DataProgram

    loop Until Exit is selected
        Main->>User: Display menu
        User->>Main: Enter choice (1-4)

        alt Choice 1 - View balance
            Main->>Operations: CALL Operations("TOTAL ")
            Operations->>Data: CALL DataProgram("READ", balance)
            Data-->>Operations: Return stored balance
            Operations-->>User: Display current balance
        else Choice 2 - Credit account
            Main->>Operations: CALL Operations("CREDIT")
            Operations->>User: Enter credit amount
            User-->>Operations: Amount
            Operations->>Data: CALL DataProgram("READ", balance)
            Data-->>Operations: Return stored balance
            Operations->>Operations: Add amount to balance
            Operations->>Data: CALL DataProgram("WRITE", balance)
            Data-->>Operations: Store updated balance
            Operations-->>User: Display new balance
        else Choice 3 - Debit account
            Main->>Operations: CALL Operations("DEBIT ")
            Operations->>User: Enter debit amount
            User-->>Operations: Amount
            Operations->>Data: CALL DataProgram("READ", balance)
            Data-->>Operations: Return stored balance

            alt Sufficient funds
                Operations->>Operations: Subtract amount from balance
                Operations->>Data: CALL DataProgram("WRITE", balance)
                Data-->>Operations: Store updated balance
                Operations-->>User: Display new balance
            else Insufficient funds
                Operations-->>User: Insufficient funds for this debit
                Note over Operations,Data: Balance remains unchanged
            end
        else Choice 4 - Exit
            Main->>Main: Set continue flag to NO
        else Invalid choice
            Main-->>User: Invalid choice, please select 1-4
        end
    end

    Main-->>User: Exiting the program. Goodbye!
```
