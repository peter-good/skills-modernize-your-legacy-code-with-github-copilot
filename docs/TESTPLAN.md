# COBOL Account Management Test Plan

This test plan validates the current COBOL account-management implementation. It is intended for business stakeholder review and will later be used to create unit and integration tests for the Node.js replacement.

| Test Case ID | Test Case Description | Pre-conditions | Test Steps | Expected Result | Actual Result | Status (Pass/Fail) | Comments |
| --- | --- | --- | --- | --- | --- | --- | --- |
| TC-001 | Application starts successfully | COBOL application is compiled and executable. | 1. Run `./accountsystem` from the project root. | The account-management menu appears with options 1 through 4 and the prompt `Enter your choice (1-4):`. | | | |
| TC-002 | Initial account balance | Start a new application process. | 1. Start the application.<br>2. Select menu option `1` to view the balance. | The displayed balance is `1000.00`. | | | Initial balance is defined in `DataProgram`. |
| TC-003 | Exit after menu is displayed | Application is running and the main menu is visible. | 1. Enter `4`. | The application displays `Exiting the program. Goodbye!` and terminates. | | | |
| TC-004 | Invalid menu choice | Application is running and the main menu is visible. | 1. Enter a menu value outside `1` through `4`, such as `5`. | The application displays `Invalid choice, please select 1-4.` and returns to the menu. | | | |
| TC-005 | View balance repeatedly | Application is running and the account has a known balance. | 1. Select menu option `1`.<br>2. Record the balance.<br>3. Select menu option `1` again. | Both views show the same current balance, and no balance change occurs. | | | |
| TC-006 | Credit a positive amount | Application is running and the account balance is `1000.00`. | 1. Select menu option `2`.<br>2. Enter `250.00`. | The account is credited and the displayed new balance is `1250.00`. | | | |
| TC-007 | Credit is retained by subsequent operations | Application is running. | 1. Credit the account by `250.00`.<br>2. Select menu option `1` to view the balance. | The displayed balance includes the credit and is `1250.00`. | | | |
| TC-008 | Credit zero | Application is running and the balance is `1000.00`. | 1. Select menu option `2`.<br>2. Enter `0.00`. | The account balance remains `1000.00`, and the operation reports the new balance. | | | |
| TC-009 | Debit less than the balance | Application is running and the account balance is `1000.00`. | 1. Select menu option `3`.<br>2. Enter `250.00`. | The account is debited and the displayed new balance is `750.00`. | | | |
| TC-010 | Debit equal to the balance | Application is running and the account balance is `1000.00`. | 1. Select menu option `3`.<br>2. Enter `1000.00`. | The debit is accepted and the new balance is `0.00`. | | | |
| TC-011 | Debit greater than the balance | Application is running and the account balance is `1000.00`. | 1. Select menu option `3`.<br>2. Enter `1000.01`. | The system displays `Insufficient funds for this debit.`; the balance remains `1000.00`. | | | |
| TC-012 | Insufficient debit does not change later reads | Application is running with a balance of `1000.00`. | 1. Attempt to debit `1000.01`.<br>2. Select menu option `1`. | The insufficient-funds message is shown and the subsequent balance view is `1000.00`. | | | |
| TC-013 | Debit zero | Application is running and the balance is `1000.00`. | 1. Select menu option `3`.<br>2. Enter `0.00`. | The debit is accepted because funds are sufficient and the balance remains `1000.00`. | | | |
| TC-014 | Debit after credit | Application is running with a balance of `1000.00`. | 1. Credit `250.00`.<br>2. Debit `500.00`.<br>3. View the balance. | The account remains in the valid range with a final balance of `750.00`. | | | Validates sequential credit and debit operations. |
| TC-015 | Debit after balance reaches zero | Application is running with a balance of `1000.00`. | 1. Debit `1000.00`.<br>2. Attempt to debit `0.01`. | The first debit produces `0.00`; the second debit is rejected with `Insufficient funds for this debit.` and the balance remains `0.00`. | | | Zero balance is permitted; negative balances are not. |
| TC-016 | Credit exceeding the numeric field capacity | Application is running with a balance of `999999.00`, set through a test fixture or prior credits. | 1. Select menu option `2`.<br>2. Enter `1.00`.<br>3. View the balance. | Record the COBOL runtime's actual result; the source has no explicit overflow check, so a particular result is not specified. | | | Stakeholders should decide how the Node.js implementation handles a credit that exceeds `PIC 9(6)V99`. |
| TC-017 | Debit and credit within numeric range | Application is running and the account is within the `PIC 9(6)V99` range. | 1. Credit an amount that keeps the balance within range.<br>2. Debit an amount less than or equal to the resulting balance.<br>3. View the result. | The displayed balance equals the starting balance plus the credit minus the debit, and remains within six integer digits and two fractional digits. | | | |
| TC-018 | Balance resets when application restarts | Application is running. | 1. Credit or debit the account to change the balance.<br>2. Exit the application.<br>3. Start a new application process.<br>4. View the balance. | The new process displays the initial balance `1000.00`; prior process memory is not retained. | | | Identifies the current lack of persistent storage. |
| TC-019 | Menu remains available after a completed operation | Application is running. | 1. View the balance.<br>2. Wait for the menu to be redisplayed.<br>3. Credit or debit an account.<br>4. Wait for the menu to be redisplayed. | Each valid operation returns control to the main menu until option `4` is selected. | | | |
| TC-020 | Invalid menu choice does not alter balance | Application is running with a known balance. | 1. Enter an invalid menu choice.<br>2. View the balance. | The invalid choice is rejected, no account operation occurs, and the balance is unchanged. | | | |
| TC-021 | Malformed transaction amount input | Application is running and a known balance has been recorded. | 1. Select credit or debit.<br>2. Enter non-numeric or malformed input when prompted.<br>3. If the application continues, view the balance. | Record the COBOL runtime response and resulting balance; the source does not define explicit validation or a guaranteed error response. | | | Stakeholders should define the Node.js validation response and whether the balance must remain unchanged. |
| TC-022 | Non-numeric menu input | Application is running and a known balance has been recorded. | 1. Enter non-numeric text at the menu prompt.<br>2. If the application continues, view the balance. | Record the COBOL runtime response; behavior for non-numeric input to `PIC 9` is not defined by the application logic. | | | Stakeholders should define the Node.js response. Numeric choices outside 1-4 are covered by TC-004. |

## Business rules summary

- The account starts at `1000.00` for each application process.
- Account balances and amounts use an implied two-decimal monetary format.
- A credit adds to the current balance.
- A debit is allowed only when the debit amount is less than or equal to the current balance.
- A debit equal to the balance produces a zero balance.
- A rejected debit does not modify the balance.
- Negative balances and overdrafts are not supported.
- A view operation does not modify the balance.
- The application loops until the user selects exit.
- The current COBOL implementation has no persistence, student identifier, account identifier, interest, fees, or transaction history.
