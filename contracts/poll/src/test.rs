#![cfg(test)]
extern crate std;
use super::{PollContract, PollContractClient};
use soroban_sdk::{Env, Address, String, Vec, symbol_short, IntoVal, Symbol, testutils::{Events, Address as _}};

#[test]
fn test_poll_lifecycle() {
    let env = Env::default();
    env.mock_all_auths();

    let contract_id = env.register(PollContract, ());
    let client = PollContractClient::new(&env, &contract_id);

    let admin = Address::generate(&env);
    let voter1 = Address::generate(&env);
    let voter2 = Address::generate(&env);

    let question = String::from_str(&env, "What is your favorite language?");
    let mut options = Vec::new(&env);
    options.push_back(String::from_str(&env, "Rust"));
    options.push_back(String::from_str(&env, "JavaScript"));

    // Create poll
    client.create_poll(&admin, &question, &options);

    // Verify question and options
    let (q, opts) = client.get_question();
    assert_eq!(q, question);
    assert_eq!(opts.get(0).unwrap(), String::from_str(&env, "Rust"));
    assert_eq!(opts.get(1).unwrap(), String::from_str(&env, "JavaScript"));

    // Verify initial results
    let mut expected_initial = Vec::new(&env);
    expected_initial.push_back(0);
    expected_initial.push_back(0);
    assert_eq!(client.get_results(), expected_initial);

    // Vote 1
    client.vote(&voter1, &0);
    
    // Verify event immediately after vote call
    let events = env.events().all();
    std::println!("DEBUG: events.len() = {}", events.len());
    let last_event = events.last().expect("No events found!");
    
    // Topic: (Symbol("vote"), 0)
    let topic_symbol: Symbol = last_event.1.get(0).unwrap().into_val(&env);
    assert_eq!(topic_symbol, symbol_short!("vote"));
    let topic_index: u32 = last_event.1.get(1).unwrap().into_val(&env);
    assert_eq!(topic_index, 0u32);
    
    // Data: (voter1, 1)
    let event_data: (Address, u32) = last_event.2.into_val(&env);
    assert_eq!(event_data.0, voter1);
    assert_eq!(event_data.1, 1);

    // Now query results (this is a separate read-only contract call)
    let mut expected_after_vote1 = Vec::new(&env);
    expected_after_vote1.push_back(1);
    expected_after_vote1.push_back(0);
    assert_eq!(client.get_results(), expected_after_vote1);

    // Vote 2
    client.vote(&voter2, &1);
    let mut expected_after_vote2 = Vec::new(&env);
    expected_after_vote2.push_back(1);
    expected_after_vote2.push_back(1);
    assert_eq!(client.get_results(), expected_after_vote2);

    // Double voting should panic (returning error)
    let result = client.try_vote(&voter1, &0);
    assert!(result.is_err());
}

