#![no_std]
use soroban_sdk::{contract, contractimpl, contracttype, Address, Env, String, Vec, symbol_short, log};

#[contract]
pub struct PollContract;

#[contracttype]
#[derive(Clone)]
pub enum DataKey {
    Admin,
    Question,
    Options,
    Votes,
    Voted(Address),
}

#[contractimpl]
impl PollContract {
    /// Initializes the poll. Only the admin can do this, and it can only be done once.
    pub fn create_poll(env: Env, admin: Address, question: String, options: Vec<String>) {
        if env.storage().instance().has(&DataKey::Admin) {
            panic!("Poll already initialized");
        }

        admin.require_auth();

        if options.len() == 0 {
            panic!("Poll must have at least one option");
        }

        env.storage().instance().set(&DataKey::Admin, &admin);
        env.storage().instance().set(&DataKey::Question, &question);
        env.storage().instance().set(&DataKey::Options, &options);

        let mut votes: Vec<u32> = Vec::new(&env);
        for _ in 0..options.len() {
            votes.push_back(0);
        }
        env.storage().instance().set(&DataKey::Votes, &votes);
    }

    /// Casts a vote for the option at option_index
    pub fn vote(env: Env, voter: Address, option_index: u32) {
        log!(&env, "vote was called for option: {}", option_index);
        voter.require_auth();

        if !env.storage().instance().has(&DataKey::Admin) {
            panic!("Poll not initialized");
        }

        let voted_key = DataKey::Voted(voter.clone());
        if env.storage().persistent().has(&voted_key) {
            panic!("Voter has already voted");
        }

        let options: Vec<String> = env.storage().instance().get(&DataKey::Options).unwrap();
        if option_index >= options.len() {
            panic!("Invalid option index");
        }

        let mut votes: Vec<u32> = env.storage().instance().get(&DataKey::Votes).unwrap();
        let current_votes = votes.get(option_index).unwrap();
        let new_votes = current_votes + 1;
        votes.set(option_index, new_votes);

        env.storage().instance().set(&DataKey::Votes, &votes);
        env.storage().persistent().set(&voted_key, &true);

        // Emit vote event: topic ("vote", option_index), data (voter, new_vote_count)
        let topic = (symbol_short!("vote"), option_index);
        env.events().publish(topic, (voter, new_votes));
    }

    /// Returns the current vote count per option
    pub fn get_results(env: Env) -> Vec<u32> {
        if !env.storage().instance().has(&DataKey::Votes) {
            return Vec::new(&env);
        }
        env.storage().instance().get(&DataKey::Votes).unwrap()
    }

    /// Returns the poll question and options
    pub fn get_question(env: Env) -> (String, Vec<String>) {
        if !env.storage().instance().has(&DataKey::Question) {
            panic!("Poll not initialized");
        }
        let question: String = env.storage().instance().get(&DataKey::Question).unwrap();
        let options: Vec<String> = env.storage().instance().get(&DataKey::Options).unwrap();
        (question, options)
    }
}

mod test;
