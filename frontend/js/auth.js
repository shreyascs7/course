// frontend/js/auth.js

document.addEventListener('DOMContentLoaded', () => {
  const loginForm = document.getElementById('loginForm');
  const registerForm = document.getElementById('registerForm');
  const logoutBtn = document.getElementById('logoutBtn');
  const userNameSpan = document.getElementById('userName');

  // URL of auth api
  const AUTH_API = '/api/auth';

  // display error on the form
  function showFormError(elementId, message) {
    const errorEl = document.getElementById(elementId);
    if (errorEl) {
      errorEl.textContent = message;
      errorEl.style.display = message ? 'block' : 'none';
    }
  }

  // Registration handler
  if (registerForm) {
    registerForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      
      const name = document.getElementById('name').value;
      const email = document.getElementById('email').value;
      const password = document.getElementById('password').value;
      
      showFormError('registerError', ''); // reset errors

      if (!name || !email || !password) {
        showFormError('registerError', 'Please fill in all fields.');
        return;
      }
      if (password.length < 6) {
        showFormError('registerError', 'Password must be at least 6 characters.');
        return;
      }

      try {
        const res = await fetch(AUTH_API + '/register', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ name, email, password })
        });
        const data = await res.json();

        if (res.ok) {
          console.log('Registration success:', data);
          window.location.href = 'dashboard.html';
        } else {
          showFormError('registerError', data.error || 'Signup failed.');
        }
      } catch (err) {
        console.error(err);
        showFormError('registerError', 'Network error. Please try again.');
      }
    });
  }

  // Login handler
  if (loginForm) {
    loginForm.addEventListener('submit', async (e) => {
      e.preventDefault();

      const email = document.getElementById('email').value;
      const password = document.getElementById('password').value;

      showFormError('loginError', '');

      if (!email || !password) {
        showFormError('loginError', 'Please enter email and password.');
        return;
      }

      try {
        const res = await fetch(AUTH_API + '/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email, password })
        });
        const data = await res.json();

        if (res.ok) {
          console.log('Login success:', data);
          window.location.href = 'dashboard.html';
        } else {
          showFormError('loginError', data.error || 'Login failed.');
        }
      } catch (err) {
        console.error(err);
        showFormError('loginError', 'Network error. Please check your connection.');
      }
    });
  }

  // Logout button
  if (logoutBtn) {
    logoutBtn.addEventListener('click', async (e) => {
      e.preventDefault();
      try {
        const res = await fetch(AUTH_API + '/logout', { method: 'POST' });
        if (res.ok) {
          window.location.href = 'index.html';
        }
      } catch (err) {
        console.log('Error logging out:', err);
      }
    });
  }

  // Check if user is logged in
  async function checkUserSession() {
    const isAuthPage = window.location.pathname.includes('login.html') || 
                       window.location.pathname.includes('register.html');
    const isDashboardPage = window.location.pathname.includes('dashboard.html') || 
                            window.location.pathname.includes('courses.html');

    try {
      const res = await fetch(AUTH_API + '/me');
      const data = await res.json();

      if (res.ok) {
        if (userNameSpan) {
          userNameSpan.textContent = data.user.name;
        }
        if (isAuthPage) {
          window.location.href = 'dashboard.html';
        }
      } else {
        if (isDashboardPage) {
          window.location.href = 'login.html';
        }
      }
    } catch (err) {
      console.log('Session check error:', err);
      if (isDashboardPage) {
        window.location.href = 'login.html';
      }
    }
  }

  checkUserSession();
});
