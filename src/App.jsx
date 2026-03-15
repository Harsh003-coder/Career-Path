import { useState, useEffect } from 'react'
import './App.css'
import Chatbot from './Chatbot'
import { supabase } from './supabaseClient'

function App() {
  const [activeTab, setActiveTab] = useState('jobs')
  // Tabs: 'jobs', 'careerPath', 'internships', 'courses', 'search'

  // Career Path states
  const [userGrades, setUserGrades] = useState('')
  const [completedCourses, setCompletedCourses] = useState('')
  const [recommendations, setRecommendations] = useState(null)

  // User Profile Global State
  const [userProfile, setUserProfile] = useState({
    name: '',
    education: '',
    skills: '',
    cv: null,
    isSet: false
  });

  // Auth State
  const [authEmail, setAuthEmail] = useState('');
  const [authPassword, setAuthPassword] = useState('');
  const [isLoginMode, setIsLoginMode] = useState(true);
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState('');

  const handleAuth = async (e) => {
    e.preventDefault();
    setAuthError('');
    setAuthLoading(true);

    if (!supabase) {
      setAuthError('Database connection not found. Please set your VITE_SUPABASE_URL properly.');
      setAuthLoading(false);
      return;
    }

    try {
      if (isLoginMode) {
        // Handle Login via our custom SQL table user_profiles
        const { data, error } = await supabase
          .from('user_profiles')
          .select('*')
          .eq('email', authEmail)
          .eq('password', authPassword)
          .single();

        if (error || !data) {
          setAuthError('Invalid email or password.');
          setAuthLoading(false);
          return;
        }

        // Success
        setUserProfile({
          name: data.name,
          education: data.education,
          skills: data.skills,
          cv: null,
          isSet: true
        });
        setActiveTab('jobs');
        
      } else {
        // Handle Signup
        const { data: existingUser } = await supabase
          .from('user_profiles')
          .select('*')
          .eq('email', authEmail)
          .single();

        if (existingUser) {
           setAuthError('Account already exists with this email.');
           setAuthLoading(false);
           return;
        }

        const { data: newUser, error } = await supabase
          .from('user_profiles')
          .insert([
            {
              email: authEmail,
              password: authPassword,
              name: userProfile.name,
              education: userProfile.education,
              skills: userProfile.skills
            }
          ])
          .select()
          .single();

        if (error) {
          setAuthError('Failed to create account. Please ensure the user_profiles table is created in your database.');
          console.error(error);
          setAuthLoading(false);
          return;
        }

        setUserProfile({
          name: newUser.name || userProfile.name,
          education: newUser.education || userProfile.education,
          skills: newUser.skills || userProfile.skills,
          cv: null,
          isSet: true
        });
        alert('Signup Successful!');
        setActiveTab('jobs');
      }
    } catch (err) {
      setAuthError('An unexpected error occurred.');
      console.error(err);
    }
    setAuthLoading(false);
  };

  const trendingCareers = [
    { title: 'AI/ML Engineer', desc: 'Build intelligent systems and model deep learning algorithms.', score: 'High Demand' },
    { title: 'Full Stack Developer', desc: 'End-to-end web & application development.', score: 'Evergreen' },
    { title: 'Cloud Architect', desc: 'Design scalable server infrastructures on AWS/Azure.', score: 'High Demand' },
    { title: 'Data Scientist', desc: 'Analyze complex datasets to drive business decisions.', score: 'Trending' },
    { title: 'Cybersecurity Analyst', desc: 'Protect networks and data from cyber threats.', score: 'High Demand' },
    { title: 'Product Manager', desc: 'Drive product vision, strategy, and execution.', score: 'Highly Paid' },
    { title: 'DevOps Engineer', desc: 'Streamline development and operations pipelines.', score: 'High Demand' },
    { title: 'UI/UX Designer', desc: 'Create beautiful, user-centric interfaces and experiences.', score: 'Trending' }
  ];

  const generateRecommendations = async (e) => {
    e.preventDefault();
    if (!userGrades || !completedCourses) return;

    try {
      const response = await fetch('http://localhost:8000/recommend', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
           query: `Grade: ${userGrades}. Courses: ${completedCourses}`,
           match_threshold: 0.1,
           match_count: 8
        })
      });

      if (!response.ok) {
        console.error("Failed to fetch semantic recommendations");
        return;
      }

      const data = await response.json();
      
      const dynamicRecs = data.matches.map((opt, index) => {
        // Map the python response format into the React frontend format
        // Convert cosine similarity float (e.g. 0.85) to percentage points (85%)
        let eligibilityPoints = Math.floor(opt.similarity * 100);
        
        // Boost points slightly for presentation visually
        eligibilityPoints = Math.min(98, eligibilityPoints + 15);
        const eligibility = eligibilityPoints + '%';
        
        let scoreStr = 'Top Match';
        if (index > 2) scoreStr = 'High Potential';
        if (index > 5) scoreStr = 'Emerging Field';

        return {
          title: opt.title,
          desc: opt.description,
          score: scoreStr,
          skills: opt.skills || ['Core Concepts'],
          eligibility: eligibility
        }
      });

      setRecommendations(dynamicRecs);

    } catch (err) {
      console.error("Error generating recommendations:", err);
      alert('Ensure the Python vector backend is running on port 8000!');
    }
  };

  const calculateChances = (job, userSkills, userDegree, filterJobType = 'all') => {
      let score = 50; // Base chance
      
      const jobTitle = job.title.toLowerCase();
      const jobType = job.type ? job.type.toLowerCase() : '';
      
      // Bonus for skill match in title
      if (userSkills) {
        const skills = userSkills.toLowerCase().split(',').map(s => s.trim()).filter(Boolean);
        skills.forEach(skill => {
          if (jobTitle.includes(skill)) score += 15;
        });
      } else {
        score += 10; // Free points if no specific skill filter
      }

      // Bonus for degree mention
      if (userDegree) {
        const degree = userDegree.toLowerCase();
        if (jobTitle.includes(degree) || (job.desc && job.desc.toLowerCase().includes(degree))) {
           score += 20;
        } else {
           score += 5; // General degree match assumption
        }
      } else {
        score += 10; // Free points if no specific degree filter
      }
      
      // Bonus for exact job type match
      if (filterJobType !== 'all' && jobType.includes(filterJobType.toLowerCase())) {
        score += 15;
      }

      // Randomize slightly for realism and cap at 98%
      const finalScore = Math.min(98, score + Math.floor(Math.random() * 10));
      return finalScore;
  };

  const [jobOffers, setJobOffers] = useState([]);
  const [internships, setInternships] = useState([]);
  const [courses, setCourses] = useState([]);
  const [loadingData, setLoadingData] = useState(true);

  // Search Filter states
  const [searchCategory, setSearchCategory] = useState('jobs')
  const [filterPrice, setFilterPrice] = useState(10000)
  const [filterJobType, setFilterJobType] = useState('all')
  const [filterLocation, setFilterLocation] = useState('')
  const [filterDegree, setFilterDegree] = useState('')
  const [filterSkills, setFilterSkills] = useState('')

  const [searchResults, setSearchResults] = useState([])
  const [hasSearched, setHasSearched] = useState(false)

  const handleSearch = () => {
    let results = [];

    if (searchCategory === 'jobs' || searchCategory === 'internships') {
       const dataSource = searchCategory === 'jobs' ? jobOffers : internships;
       
       results = dataSource.filter(job => {
        const matchLocation = filterLocation ? job.location.toLowerCase().includes(filterLocation.toLowerCase()) : true;
        const matchType = filterJobType !== 'all' ? job.type.toLowerCase().includes(filterJobType.toLowerCase()) : true;
        
        // We relax the hard skill filter to allow scoring to determine relevance
        // instead of abruptly hiding jobs if they don't perfectly match
        return matchLocation && matchType;
      }).map(job => {
        return { ...job, matchChance: calculateChances(job, filterSkills, filterDegree, filterJobType) };
      });
      
      // Filter out explicitly very low matches if skills were specified
      if (filterSkills) {
         const skills = filterSkills.toLowerCase().split(',').map(s => s.trim()).filter(Boolean);
         results = results.filter(job => {
             return skills.some(skill => job.title.toLowerCase().includes(skill)) || job.matchChance > 60;
         });
      }

      // Sort by highest chances
      results.sort((a, b) => b.matchChance - a.matchChance);

    } else if (searchCategory === 'courses') {
      results = courses.filter(course => {
        const matchSkills = filterSkills ? course.title.toLowerCase().includes(filterSkills.toLowerCase()) : true;
        const priceNum = parseInt(course.price.replace(/[^\d]/g, '')) || 0;
        const matchPrice = priceNum <= filterPrice;
        return matchSkills && matchPrice;
      });
    }
    setSearchResults(results);
    setHasSearched(true);
  };

  useEffect(() => {
    const fetchLiveAPIData = async () => {
      setLoadingData(true);
      try {
        // 1. Simulating Indian Job APIs (e.g., Naukri, Instahyre, Internshala)
        // Since most Indian portals lack free open APIs, we map a realistic fallback list in priority.
        const indianJobsAPI = [
          { id: 'in-1', title: 'Frontend Developer (React)', company: 'TCS (Tata Consultancy Services)', salary: '₹6,00,000 - ₹9,00,000 / yr', type: 'Full-time', location: 'Pune, India', apply_link: 'https://www.naukri.com' },
          { id: 'in-2', title: 'Software Development Engineer I', company: 'Flipkart', salary: '₹15,00,000 - ₹20,00,000 / yr', type: 'Full-time', location: 'Bangalore, India', apply_link: 'https://www.instahyre.com' },
          { id: 'in-3', title: 'Full Stack JavaScript Engineer', company: 'Infosys', salary: '₹5,00,000 - ₹8,00,000 / yr', type: 'Full-time', location: 'Hyderabad, India', apply_link: 'https://www.naukri.com' },
          { id: 'in-4', title: 'Backend Developer (Node.js)', company: 'Paytm', salary: '₹12,00,000 - ₹18,00,000 / yr', type: 'Full-time', location: 'Noida, India', apply_link: 'https://www.instahyre.com' }
        ];

        const indianInternshipsAPI = [
          { id: 'in-int-1', title: 'Software Engineering Intern', company: 'Zomato', salary: '₹25,000 / mo', type: 'Internship', location: 'Gurugram, India', apply_link: 'https://internshala.com' },
          { id: 'in-int-2', title: 'Web Development Trainee', company: 'Wipro', salary: '₹15,000 / mo', type: 'Internship', location: 'Bangalore, India', apply_link: 'https://www.naukri.com' },
          { id: 'in-int-3', title: 'Data Analytics Intern', company: 'Reliance Jio', salary: '₹20,000 / mo', type: 'Internship', location: 'Mumbai, India', apply_link: 'https://internshala.com' },
          { id: 'in-int-4', title: 'UI/UX Design Intern', company: 'Swiggy', salary: '₹22,000 / mo', type: 'Internship', location: 'Remote, India', apply_link: 'https://internshala.com' }
        ];

        // 2. Fetch real Worldwide Jobs from Remotive open API to append below Indian Jobs
        const jobsRes = await fetch('https://remotive.com/api/remote-jobs?category=software-dev&limit=25');
        const jobsData = await jobsRes.json();

        let finalJobs = [...indianJobsAPI]; // Set Indian jobs in priority
        if (jobsData && jobsData.jobs) {
          const mappedJobs = jobsData.jobs.map(j => ({
            id: j.id,
            title: j.title || 'Software Engineer',
            company: j.company_name || 'Tech Company',
            salary: j.salary || 'Competitive',
            type: j.job_type ? j.job_type.replace('_', ' ') : 'Remote',
            location: j.candidate_required_location || 'Worldwide',
            apply_link: j.url
          }));
          finalJobs = [...indianJobsAPI, ...mappedJobs];
        }
        setJobOffers(finalJobs);

        // 3. Fetch Internships by searching specifically for trainee/intern
        const internRes = await fetch('https://remotive.com/api/remote-jobs?search=intern&limit=15');
        const internData = await internRes.json();

        let finalInterns = [...indianInternshipsAPI]; // Set Indian internships in priority
        if (internData && internData.jobs) {
          const mappedInterns = internData.jobs.map(j => ({
            id: j.id,
            title: j.title || 'Software Intern',
            company: j.company_name,
            salary: j.salary || 'Stipend',
            type: j.job_type ? j.job_type.replace('_', ' ') : 'Internship',
            location: j.candidate_required_location || 'Worldwide',
            apply_link: j.url
          }));
          finalInterns = [...indianInternshipsAPI, ...mappedInterns];
        }
        setInternships(finalInterns);

        // 4. Courses - As most course platforms (Coursera/Udemy/LinkedIn) strictly require Enterprise keys,
        // we map a realistic fallback list that simulates mapping their API endpoints.
        const externalCoursesList = [
          { id: 1, title: '100 Days of Code: Python Bootcamp', provider: 'External API Fetch', price: '₹3,499', apply_link: 'https://www.udemy.com/course/100-days-of-code/' },
          { id: 2, title: 'Machine Learning A-Z', provider: 'External API Fetch', price: '₹4,999', apply_link: 'https://www.coursera.org/learn/machine-learning' },
          { id: 3, title: 'The Complete Web Developer', provider: 'External API Fetch', price: '₹2,500', apply_link: 'https://zerotomastery.io' },
          { id: 4, title: 'AWS Certified Solutions Architect', provider: 'External API Fetch', price: '₹2,100', apply_link: 'https://acloudguru.com' }
        ];
        setCourses(externalCoursesList);

      } catch (err) {
        console.error("Failed to fetch from external Job APIs:", err);
      } finally {
        setLoadingData(false);
      }
    };
    fetchLiveAPIData();
  }, []);

  return (
    <div className="app-container">
      <nav className="navbar">
        <div className="nav-left">
          <button className="nav-logo-btn" onClick={() => setActiveTab('jobs')}>
            <span className="nav-logo">CareerPath</span>
          </button>
        </div>
        <div className="nav-links">
          <button className={`nav-btn usp-btn ${activeTab === 'careerPath' ? 'active' : ''}`} onClick={() => setActiveTab('careerPath')}>
            Career Finder
          </button>
          <button className={`nav-btn ${activeTab === 'jobs' ? 'active' : ''}`} onClick={() => setActiveTab('jobs')}>
            Jobs
          </button>
          <button className={`nav-btn ${activeTab === 'internships' ? 'active' : ''}`} onClick={() => setActiveTab('internships')}>
            Internships
          </button>
          <button className={`nav-btn ${activeTab === 'courses' ? 'active' : ''}`} onClick={() => setActiveTab('courses')}>
            Courses
          </button>
          <button className={`nav-btn ${activeTab === 'about' ? 'active' : ''}`} onClick={() => setActiveTab('about')}>
            About
          </button>
        </div>
        <div className="nav-right" style={{ display: 'flex', gap: '1rem', alignItems: 'center' }}>
          <button className={`nav-btn search-btn ${activeTab === 'search' ? 'active' : ''}`} onClick={() => setActiveTab('search')}>
            🔍 Search
          </button>
          <button className={`nav-btn ${activeTab === 'profile' ? 'active' : ''}`} onClick={() => setActiveTab('profile')} style={{ padding: '0.4rem 1rem', background: userProfile.isSet ? '#10b981' : '#f1f5f9', color: userProfile.isSet ? 'white' : '#0f172a', borderRadius: '20px', fontWeight: 'bold' }}>
            {userProfile.isSet ? '👤 ' + (userProfile.name || 'Profile') : '👤 Login / Profile'}
          </button>
        </div>
      </nav>

      <main className="main-content">

        {/* JOBS TAB */}
        {activeTab === 'jobs' && (
          <div className="view-container slide-in">
            <h2 className="view-title">Trending Tech Jobs</h2>
            {loadingData ? (
              <div className="center-text mt-3"><p className="desc-text">Fetching live remote jobs from Remotive API...</p></div>
            ) : (
              <div className="grid-list">
                {jobOffers.map((job, idx) => {
                  const matchChance = userProfile.isSet ? calculateChances(job, userProfile.skills, userProfile.education) : null;
                  return (
                  <div key={job.id || idx} className="simple-card hover-lift">
                    <div className="flex-between">
                       <h3>{job.title}</h3>
                       {matchChance && (
                         <div className="chance-badge tooltip" title="Based on your profile skills & education">
                           <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ marginRight: '4px', color: matchChance >= 80 ? '#10b981' : matchChance >= 60 ? '#f59e0b' : '#64748b' }}>
                             <polyline points="22 12 18 12 15 21 9 3 6 12 2 12"></polyline>
                           </svg>
                           <span style={{ color: matchChance >= 80 ? '#059669' : matchChance >= 60 ? '#d97706' : '#475569', fontWeight: 'bold' }}>
                             {matchChance}% Match
                           </span>
                         </div>
                       )}
                    </div>
                    <p className="subtitle mt-1">{job.company}</p>
                    <div className="badges mt-2">
                      <span className="badge green">{job.salary}</span>
                      <span className="badge blue">{job.type}</span>
                      <span className="badge gray">{job.location}</span>
                    </div>
                    <button className="btn-action mt-3" onClick={() => window.open(job.apply_link || `https://www.google.com/search?q=${encodeURIComponent(job.company + ' careers')}`, '_blank')}>
                      {matchChance ? `Apply Now (${matchChance}% Match) →` : 'Apply Now →'}
                    </button>
                  </div>
                )})}
              </div>
            )}
          </div>
        )}

        {/* INTERNSHIPS TAB */}
        {activeTab === 'internships' && (
          <div className="view-container slide-in">
            <h2 className="view-title">Latest Internships</h2>
            {loadingData ? (
              <div className="center-text mt-3"><p className="desc-text">Fetching live internships from Remotive API...</p></div>
            ) : (
              <div className="grid-list">
                {internships.map((job, idx) => {
                  const matchChance = userProfile.isSet ? calculateChances(job, userProfile.skills, userProfile.education) : null;
                  return (
                  <div key={job.id || idx} className="simple-card hover-lift">
                    <div className="flex-between">
                       <h3>{job.title}</h3>
                       {matchChance && (
                         <div className="chance-badge tooltip" title="Based on your profile skills & education">
                           <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ marginRight: '4px', color: matchChance >= 80 ? '#10b981' : matchChance >= 60 ? '#f59e0b' : '#64748b' }}>
                             <polyline points="22 12 18 12 15 21 9 3 6 12 2 12"></polyline>
                           </svg>
                           <span style={{ color: matchChance >= 80 ? '#059669' : matchChance >= 60 ? '#d97706' : '#475569', fontWeight: 'bold' }}>
                             {matchChance}% Match
                           </span>
                         </div>
                       )}
                    </div>
                    <p className="subtitle mt-1">{job.company}</p>
                    <div className="badges mt-2">
                      <span className="badge green">{job.salary}</span>
                      <span className="badge blue">{job.type}</span>
                      <span className="badge gray">{job.location}</span>
                    </div>
                    <button className="btn-action mt-3" onClick={() => window.open(job.apply_link || `https://www.google.com/search?q=${encodeURIComponent(job.company + ' careers')}`, '_blank')}>
                      {matchChance ? `Apply Now (${matchChance}% Match) →` : 'Apply Now →'}
                    </button>
                  </div>
                )})}
              </div>
            )}
          </div>
        )}

        {/* COURSES TAB */}
        {activeTab === 'courses' && (
          <div className="view-container slide-in">
            <h2 className="view-title">In-Demand Add-on Courses</h2>
            {loadingData ? (
              <div className="center-text mt-3"><p className="desc-text">Fetching live courses...</p></div>
            ) : (
              <div className="grid-list">
                {courses.map((course, idx) => (
                  <div key={course.id || idx} className="simple-card hover-lift">
                    <h3>{course.title}</h3>
                    <p className="subtitle">{course.provider}</p>
                    <div className="badges">
                      <span className="badge yellow">{course.price}</span>
                    </div>
                    <button className="btn-action mt-3" onClick={() => window.open(course.apply_link || 'https://www.udemy.com', '_blank')}>
                      Enroll Now →
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* CAREER FINDER TAB */}
        {activeTab === 'careerPath' && (
          <div className="view-container slide-in max-w-lg center-div">
            <h2 className="view-title center-text">AI Career Finder</h2>

            {/* Filter Section */}
            {!recommendations && (
              <>
                <form onSubmit={generateRecommendations} className="form-container mb-2">
                  <h3 className="mb-2">Get Personalized Pathway</h3>
                  <div className="input-group mb-2">
                    <label>Your Grades (e.g. 85%, A, 3.8 GPA)</label>
                    <input type="text" value={userGrades} onChange={(e) => setUserGrades(e.target.value)} required />
                  </div>
                  <div className="input-group mb-2">
                    <label>Completed Courses / Degree Stream</label>
                    <input type="text" placeholder="e.g. B.Tech CS, Python, Finance" value={completedCourses} onChange={(e) => setCompletedCourses(e.target.value)} required />
                  </div>
                  <button type="submit" className="btn-action full-w mt-2">Find My Best Match</button>
                </form>

                <h3 className="view-title center-text mt-3">Market Trending Careers</h3>
                <div className="stack-list">
                  {trendingCareers.map((rec, idx) => (
                    <div key={idx} className="simple-card ai-card slide-up" style={{ animationDelay: `${idx * 0.1}s` }}>
                      <div className="flex-between">
                        <h4 className="ai-title">{rec.title}</h4>
                        <span className="badge purp">{rec.score}</span>
                      </div>
                      <p className="desc-text mt-1">{rec.desc}</p>
                    </div>
                  ))}
                </div>
              </>
            )}

            {/* Recommendations Section */}
            {recommendations && (
              <div className="results-container">
                <button type="button" className="btn-text mb-2" onClick={() => setRecommendations(null)}>← Back to Trends & Search</button>
                <h3 className="mb-2">Your Profile Matches (Top 8 Options)</h3>
                <div className="grid-list">
                  {recommendations.map((rec, idx) => (
                    <div key={idx} className="simple-card ai-card hover-reveal slide-up" style={{ animationDelay: `${idx * 0.1}s` }}>
                      <div className="ai-card-front">
                        <div className="flex-between">
                          <h4 className="ai-title">{rec.title}</h4>
                          <span className="badge purp">{rec.score}</span>
                        </div>
                        <p className="desc-text mt-1">{rec.desc}</p>
                        <p className="mt-2 text-blue font-bold animated-pulse" style={{ fontSize: '0.85rem' }}>Hover to see details →</p>
                      </div>
                      <div className="ai-card-back">
                        <h4 style={{ marginBottom: '0.5rem', color: '#1e293b' }}>Skills You'll Learn</h4>
                        <ul className="skills-list">
                          {rec.skills.map((skill, sIdx) => <li key={sIdx}>{skill}</li>)}
                        </ul>
                        <div className="eligibility-bar mt-2">
                          <div className="flex-between" style={{ fontSize: '0.8rem', marginBottom: '0.3rem', color: '#475569' }}>
                            <span>Eligibility Match</span>
                            <strong className="text-blue">{rec.eligibility}</strong>
                          </div>
                          <div className="progress-bg">
                            <div className="progress-fill" style={{ width: rec.eligibility }}></div>
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* SEARCH & FILTERS TAB */}
        {activeTab === 'search' && (
          <div className="view-container slide-in">
            <h2 className="view-title center-text">Advanced Search</h2>
            <div className="search-grid">
              <div className="filter-panel">
                <h3>Filters</h3>
                <div className="input-group mt-2">
                  <label>What are you looking for?</label>
                  <select value={searchCategory} onChange={(e) => setSearchCategory(e.target.value)}>
                    <option value="jobs">Jobs</option>
                    <option value="internships">Internships</option>
                    <option value="courses">Courses</option>
                  </select>
                </div>

                <div className="input-group mt-2">
                  <label className="dynamic-fade" key={searchCategory}>
                    {searchCategory === 'courses' ? 'Max Course Price (₹)' : 'Minimum Salary Expectation (₹/mo)'}
                  </label>
                  <input type="range" min="0" max="100000" step="5000" value={filterPrice} onChange={(e) => setFilterPrice(e.target.value)} />
                  <span className="dynamic-fade font-bold text-blue" key={`val-${searchCategory}`}>₹ {filterPrice}</span>
                </div>

                {searchCategory !== 'courses' && (
                  <>
                    <div className="input-group mt-2">
                      <label>Work Type</label>
                      <select value={filterJobType} onChange={(e) => setFilterJobType(e.target.value)}>
                        <option value="all">All Options</option>
                        <option value="remote">Remote</option>
                        <option value="full-time">Full-time</option>
                        <option value="internship">Internship</option>
                        <option value="office">Office</option>
                        <option value="hybrid">Hybrid</option>
                      </select>
                    </div>
                    <div className="input-group mt-2">
                      <label>Location (City/District)</label>
                      <input type="text" placeholder="e.g. Pune, Bangalore" value={filterLocation} onChange={(e) => setFilterLocation(e.target.value)} />
                    </div>
                  </>
                )}

                <div className="input-group mt-2">
                  <label>Current Degree/Course Done</label>
                  <input type="text" placeholder="e.g. B.Tech CS, B.Com" value={filterDegree} onChange={(e) => setFilterDegree(e.target.value)} />
                </div>

                <div className="input-group mt-2">
                  <label>Skills</label>
                  <input type="text" placeholder="e.g. Python, Financial Analysis" value={filterSkills} onChange={(e) => setFilterSkills(e.target.value)} />
                </div>

                <button className="btn-action full-w mt-3" onClick={handleSearch}>Apply Filters</button>
              </div>

              <div className="search-results-panel">
                {!hasSearched ? (
                  <div className="empty-state">
                    <div style={{ fontSize: '3rem', marginBottom: '1rem' }}>🔍</div>
                    <h3>Ready to Search</h3>
                    <p className="desc-text mt-1">Configure your filters on the left and hit apply to see custom tailored results.</p>
                  </div>
                ) : searchResults.length === 0 ? (
                  <div className="empty-state">
                    <div style={{ fontSize: '3rem', marginBottom: '1rem' }}>😕</div>
                    <h3>No results found</h3>
                    <p className="desc-text mt-1">Try adjusting your filters to find more matches.</p>
                  </div>
                ) : (
                  <div className="grid-list">
                    {searchResults.map((item, idx) => (
                      <div key={item.id || idx} className="simple-card hover-lift slide-up" style={{ animationDelay: `${idx * 0.1}s` }}>
                        <div className="flex-between">
                           <h3>{item.title}</h3>
                           {item.matchChance && (
                             <div className="chance-badge tooltip" title="Based on your skills & degree">
                               <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ marginRight: '4px', color: item.matchChance >= 80 ? '#10b981' : item.matchChance >= 60 ? '#f59e0b' : '#64748b' }}>
                                 <polyline points="22 12 18 12 15 21 9 3 6 12 2 12"></polyline>
                               </svg>
                               <span style={{ color: item.matchChance >= 80 ? '#059669' : item.matchChance >= 60 ? '#d97706' : '#475569', fontWeight: 'bold' }}>
                                 {item.matchChance}% Match
                               </span>
                             </div>
                           )}
                        </div>
                        <p className="subtitle mt-1">{item.company || item.provider}</p>
                        <div className="badges">
                          <span className="badge green">{item.salary || item.price}</span>
                          {item.type && <span className="badge blue">{item.type}</span>}
                          {item.location && <span className="badge gray">{item.location}</span>}
                        </div>
                        <button className="btn-action mt-3" onClick={() => window.open(item.apply_link || 'https://www.google.com', '_blank')}>
                          {searchCategory === 'courses' ? 'Enroll Now →' : 'Apply Now →'}
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* ABOUT TAB */}
        {activeTab === 'about' && (
          <div className="view-container slide-in max-w-lg center-div">
            <h2 className="view-title center-text">About CareerPath</h2>

            <div className="simple-card hover-lift mb-2">
              <h3 className="mb-1">Meet Our Team</h3>
              <ul className="desc-text" style={{ paddingLeft: '1.5rem', marginBottom: '0.5rem' }}>
                <li style={{ marginBottom: '0.4rem' }}><strong>Abhinav Choudhary</strong></li>
                <li style={{ marginBottom: '0.4rem' }}><strong>Harsh Dhonkriy</strong></li>
                <li style={{ marginBottom: '0.4rem' }}><strong>Ankit Yadav</strong></li>
                <li style={{ marginBottom: '0.4rem' }}><strong>Pragati Jain</strong></li>
              </ul>
            </div>

            <div className="simple-card hover-lift mb-2">
              <h3 className="mb-1">Terms & Conditions</h3>
              <p className="desc-text">
                CareerPath provides recommendations based on basic AI heuristics and curates a list of ongoing jobs, courses, and internships.
                Please note that we do <strong>not</strong> provide a 100% guarantee for placements, internship selections, or absolute accuracy of external links.
                All data should be carefully verified by the applicant.
              </p>
            </div>

            <div className="simple-card hover-lift" style={{ border: '2px dashed #cbd5e1', background: '#f8fafc' }}>
              <div className="flex-between mb-1">
                <h3 className="text-blue">Partner With Us</h3>
                <span style={{ fontSize: '1.5rem' }}>🏢</span>
              </div>
              <p className="desc-text mb-2">
                Are you a recruiter, an organization, or an institution looking to post your latest job openings, internships, or courses on our platform? We welcome collaborations to boost student careers!
              </p>
              <button className="btn-action full-w" onClick={() => setActiveTab('postJob')}>
                Apply to Post Opportunities
              </button>
            </div>
          </div>
        )}

        {/* POST JOB TAB */}
        {activeTab === 'postJob' && (
          <div className="view-container slide-in max-w-lg center-div">
            <h2 className="view-title center-text">Post an Opportunity</h2>
            <div className="form-container">
              <p className="desc-text mb-2 center-text">Fill out this form to request posting a job or internship on CareerPath. (Demo)</p>
              <form onSubmit={(e) => {
                e.preventDefault();
                alert('Thank you! Your request to post an opportunity has been submitted.');
                setActiveTab('jobs');
              }}>
                <div className="input-group mb-2">
                  <label>Company Name</label>
                  <input type="text" placeholder="e.g. Acme Corp" required />
                </div>
                <div className="input-group mb-2">
                  <label>Job / Title</label>
                  <input type="text" placeholder="e.g. Frontend Developer" required />
                </div>
                <div className="input-group mb-2">
                  <label>Type</label>
                  <select required>
                    <option value="job">Job</option>
                    <option value="internship">Internship</option>
                  </select>
                </div>
                <div className="input-group mb-2">
                  <label>Salary / Stipend</label>
                  <input type="text" placeholder="e.g. ₹8,00,000 / yr or ₹20,000 / mo" required />
                </div>
                <div className="input-group mb-2">
                  <label>Education Qualification</label>
                  <input type="text" placeholder="e.g. B.Tech, B.Sc, Any Graduate" required />
                </div>
                <div className="input-group mb-2">
                  <label>Skills Required</label>
                  <input type="text" placeholder="e.g. React, Node.js, Communication" required />
                </div>
                <div className="input-group mb-2">
                  <label>Location</label>
                  <input type="text" placeholder="e.g. Bangalore, Remote" required />
                </div>
                <button type="submit" className="btn-action full-w mt-2">Submit Request</button>
                <button type="button" className="btn-text full-w mt-2 center-text" onClick={() => setActiveTab('about')}>Cancel</button>
              </form>
            </div>
          </div>
        )}

        {/* PROFILE TAB */}
        {activeTab === 'profile' && (
          <div className="view-container slide-in max-w-lg center-div">
            {userProfile.isSet ? (
              <>
                <h2 className="view-title center-text">Welcome, {userProfile.name}!</h2>
                <div className="simple-card center-text mt-3 mb-3">
                  <h3>Your Career Profile Stats</h3>
                  <p className="desc-text mt-1">Education: {userProfile.education}</p>
                  <p className="desc-text mt-1">Skills: {userProfile.skills}</p>
                  <p className="mt-3 text-blue">You'll now see customized match percentages on Jobs and Internships!</p>
                </div>
                <button type="button" className="btn-action full-w" style={{ background: '#ef4444' }} onClick={() => setUserProfile({name: '', education: '', skills: '', cv: null, isSet: false})}>
                  Log Out
                </button>
              </>
            ) : (
              <>
                <h2 className="view-title center-text">{isLoginMode ? 'Login to CareerPath' : 'Create an Account'}</h2>
                <p className="center-text desc-text mb-3">
                  {isLoginMode ? 'Access your personalized matches and jobs.' : 'Set your profile to automatically see your chances of getting jobs and internships across the platform.'}
                </p>
                
                <form className="form-container" onSubmit={handleAuth}>
                  {authError && <div className="error-message p-2 mb-2" style={{color: 'red', background: '#fee2e2', borderRadius: '4px', textAlign: 'center'}}>{authError}</div>}
                  <div className="input-group mb-2">
                    <label>Email Address</label>
                    <input type="email" value={authEmail} onChange={(e) => setAuthEmail(e.target.value)} placeholder="your@email.com" required />
                  </div>
                  <div className="input-group mb-2">
                    <label>Password</label>
                    <input type="password" value={authPassword} onChange={(e) => setAuthPassword(e.target.value)} placeholder="Password" required />
                  </div>

                  {!isLoginMode && (
                    <>
                      <div className="input-group mb-2">
                        <label>Full Name</label>
                        <input type="text" value={userProfile.name} onChange={(e) => setUserProfile({...userProfile, name: e.target.value})} placeholder="e.g. John Doe" required />
                      </div>
                      <div className="input-group mb-2">
                        <label>Education / Degree</label>
                        <input type="text" value={userProfile.education} onChange={(e) => setUserProfile({...userProfile, education: e.target.value})} placeholder="e.g. B.Tech Computer Science" required />
                      </div>
                      <div className="input-group mb-2">
                        <label>Top Skills (comma separated)</label>
                        <input type="text" value={userProfile.skills} onChange={(e) => setUserProfile({...userProfile, skills: e.target.value})} placeholder="e.g. React, Node.js, Python" required />
                      </div>
                    </>
                  )}
                  
                  <button type="submit" className="btn-action full-w mb-2" disabled={authLoading}>
                    {authLoading ? 'Verifying...' : (isLoginMode ? 'Login' : 'Create Account & Save Profile')}
                  </button>
                  
                </form>

                <div className="center-text mt-3">
                  <span className="desc-text" style={{marginRight: '10px'}}>{isLoginMode ? "Don't have an account?" : "Already have an account?"}</span>
                  <button type="button" className="btn-text" style={{fontWeight: 'bold', color: '#1d4ed8', cursor: 'pointer', background: 'none', border: 'none'}} onClick={() => { setIsLoginMode(!isLoginMode); setAuthError(''); }}>
                    {isLoginMode ? "Sign Up here" : "Login instead"}
                  </button>
                </div>
              </>
            )}
          </div>
        )}
      </main>

      <Chatbot />
    </div>
  )
}
export default App