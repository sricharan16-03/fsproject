// script.js
document.addEventListener('DOMContentLoaded', () => {
    // DOM Elements
    const authSection = document.getElementById('auth-section');
    const quizSection = document.getElementById('quiz-section');
    const resultSection = document.getElementById('result-section');

    const authForm = document.getElementById('auth-form');
    const authTitle = document.getElementById('auth-title');
    const authBtn = document.getElementById('auth-btn');
    const toggleAuthBtn = document.getElementById('toggle-auth');
    const authError = document.getElementById('auth-error');

    const welcomeMsg = document.getElementById('welcome-msg');
    const logoutBtn = document.getElementById('logout-btn');
    const logoutBtnResult = document.getElementById('logout-btn-result');
    const quizContainer = document.getElementById('quiz-container');
    const submitQuizBtn = document.getElementById('submit-quiz-btn');

    const scoreVal = document.getElementById('score-val');
    const totalVal = document.getElementById('total-val');
    const resultMessage = document.getElementById('result-message');
    const downloadCertBtn = document.getElementById('download-cert-btn');
    const retakeBtn = document.getElementById('retake-btn');

    // State
    let isLoginMode = true;
    let questionsData = [];

    // --- Authentication Flow ---

    const checkAuthStatus = async () => {
        try {
            const res = await fetch('/api/check-auth');
            const data = await res.json();
            if (data.authenticated) {
                showQuizState(data.username);
            } else {
                showAuthState();
            }
        } catch (error) {
            console.error('Error checking auth state:', error);
            showAuthState();
        }
    };

    toggleAuthBtn.addEventListener('click', () => {
        isLoginMode = !isLoginMode;
        authTitle.innerText = isLoginMode ? 'Login' : 'Register';
        authBtn.innerText = isLoginMode ? 'Login' : 'Register';
        toggleAuthBtn.innerText = isLoginMode ? 'Register' : 'Login';

        const confirmPwGroup = document.getElementById('confirm-password-group');
        const confirmPwInput = document.getElementById('confirm-password');

        if (isLoginMode) {
            confirmPwGroup.classList.add('hidden');
            confirmPwInput.removeAttribute('required');
        } else {
            confirmPwGroup.classList.remove('hidden');
            confirmPwInput.setAttribute('required', 'true');
        }

        document.querySelector('#auth-switch-text').innerHTML = isLoginMode
            ? `Don't have an account? <span id="toggle-auth">Register</span>`
            : `Already have an account? <span id="toggle-auth">Login</span>`;

        // Re-attach listener due to innerHTML change
        document.getElementById('toggle-auth').addEventListener('click', () => toggleAuthBtn.click());
        authError.classList.add('hidden');
    });

    authForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const username = document.getElementById('username').value;
        const password = document.getElementById('password').value;

        if (!isLoginMode) {
            const confirmPassword = document.getElementById('confirm-password').value;
            if (password !== confirmPassword) {
                authError.innerText = 'Passwords do not match!';
                authError.classList.remove('hidden');
                return;
            }
        }

        const endpoint = isLoginMode ? '/api/login' : '/api/register';

        try {
            const res = await fetch(endpoint, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ username, password })
            });
            const data = await res.json();

            if (!res.ok) {
                authError.innerText = data.error;
                authError.classList.remove('hidden');
                return;
            }

            if (isLoginMode) {
                showQuizState(data.username);
            } else {
                // Auto login after registration
                isLoginMode = true;
                toggleAuthBtn.click(); // Switch back to login view
                authError.innerText = 'Registration successful. You can now login.';
                authError.classList.remove('hidden');
                authError.style.color = 'var(--success)';
            }
        } catch (error) {
            console.error('Auth Error:', error);
            authError.innerText = 'Something went wrong. Try again later.';
            authError.classList.remove('hidden');
        }
    });

    const logout = async () => {
        try {
            await fetch('/api/logout', { method: 'POST' });
            showAuthState();
        } catch (error) {
            console.error('Logout error:', error);
        }
    };

    logoutBtn.addEventListener('click', logout);
    logoutBtnResult.addEventListener('click', logout);

    // --- Quiz Flow ---

    const fetchQuestions = async () => {
        try {
            const res = await fetch('/api/questions');
            if (res.status === 401) {
                showAuthState();
                return;
            }
            questionsData = await res.json();
            renderQuiz();
        } catch (error) {
            console.error('Error fetching questions:', error);
            quizContainer.innerHTML = '<p class="error-msg">Failed to load questions.</p>';
        }
    };

    const escapeHTML = (str) => {
        const div = document.createElement('div');
        div.textContent = str;
        return div.innerHTML;
    };

    const renderQuiz = () => {
        if (questionsData.length === 0) {
            quizContainer.innerHTML = '<p>No questions available right now.</p>';
            return;
        }

        quizContainer.innerHTML = '';
        questionsData.forEach((q, index) => {
            const qBlock = document.createElement('div');
            qBlock.className = 'question-block fade-in';
            qBlock.style.animationDelay = `${index * 0.1}s`;

            qBlock.innerHTML = `
                <div class="question-text">${index + 1}. ${escapeHTML(q.question_text)}</div>
                <div class="options-container">
                    <label class="option-label">
                        <input type="radio" name="q_${q.id}" value="A" required>
                        ${escapeHTML(q.option_a)}
                    </label>
                    <label class="option-label">
                        <input type="radio" name="q_${q.id}" value="B">
                        ${escapeHTML(q.option_b)}
                    </label>
                    <label class="option-label">
                        <input type="radio" name="q_${q.id}" value="C">
                        ${escapeHTML(q.option_c)}
                    </label>
                    <label class="option-label">
                        <input type="radio" name="q_${q.id}" value="D">
                        ${escapeHTML(q.option_d)}
                    </label>
                </div>
            `;
            quizContainer.appendChild(qBlock);
        });

        submitQuizBtn.classList.remove('hidden');
    };

    submitQuizBtn.addEventListener('click', async () => {
        const answers = {};
        let allAnswered = true;

        questionsData.forEach(q => {
            const selected = document.querySelector(`input[name="q_${q.id}"]:checked`);
            if (selected) {
                answers[q.id] = selected.value;
            } else {
                allAnswered = false;
            }
        });

        if (!allAnswered) {
            alert('Please answer all questions before submitting.');
            return;
        }

        try {
            const res = await fetch('/api/submit', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ answers })
            });

            if (res.status === 401) {
                showAuthState();
                return;
            }

            const result = await res.json();
            showResultState(result);
        } catch (error) {
            console.error('Error submitting quiz:', error);
            alert('Error submitting quiz. Check connection.');
        }
    });

    retakeBtn.addEventListener('click', () => {
        fetchQuestions();
        showQuizState(welcomeMsg.innerText.replace('Hi, ', '')); // keep name
    });

    downloadCertBtn.addEventListener('click', () => {
        window.open('/api/certificate', '_blank');
    });

    // --- UI State Management ---

    const showAuthState = () => {
        authSection.classList.remove('hidden');
        quizSection.classList.add('hidden');
        resultSection.classList.add('hidden');
        authForm.reset();
        authError.classList.add('hidden');
        authError.style.color = 'var(--error)';
    };

    const showQuizState = (username) => {
        authSection.classList.add('hidden');
        resultSection.classList.add('hidden');
        quizSection.classList.remove('hidden');
        welcomeMsg.innerText = `Hi, ${username}`;
        fetchQuestions();
    };

    const showResultState = (result) => {
        quizSection.classList.add('hidden');
        resultSection.classList.remove('hidden');

        scoreVal.innerText = result.score;
        totalVal.innerText = result.total;

        if (result.passed) {
            resultMessage.innerText = 'Congratulations! You passed the quiz.';
            resultMessage.style.color = 'var(--success)';
            downloadCertBtn.classList.remove('hidden');
        } else {
            resultMessage.innerText = 'You did not pass the quiz. Try again!';
            resultMessage.style.color = 'var(--error)';
            downloadCertBtn.classList.add('hidden');
        }
    };

    // Init
    checkAuthStatus();
});
