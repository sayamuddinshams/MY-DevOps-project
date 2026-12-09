// Teacher.js

import React, { useState, useEffect, useCallback } from 'react';
import './Teacher.css';
import { Link } from 'react-router-dom';
import { API_BASE_URL } from './config';

function Teacher() {
  const [TeacherData, setTeacherData] = useState({
    name: '',
    subject: '',
    class: ''
  });

  const [data, setData] = useState([]);

  const getData = useCallback(() => {
    fetch(`${API_BASE_URL}/teacher`)
      .then((res) => res.json())
      .then((data) => {
        if (!Array.isArray(data)) {
          console.error('API returned data that is not an array:', data);
          return;
        }
        setData(data);
      })
      .catch((err) => console.log('Error fetching teacher data:', err));
  }, []);

  useEffect(() => {
    getData();
  }, [getData]);

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setTeacherData({ ...TeacherData, [name]: value });
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const payload = { ...TeacherData };
    setTeacherData({
      name: '',
      subject: '',
      class: '',
    });

    const requestOptions = {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    };

    fetch(`${API_BASE_URL}/addteacher`, requestOptions)
      .then((res) => res.json())
      .then(() => {
        getData();
      })
      .catch((err) => console.log(err));
  };

  const handleDelete = (id) => {
    fetch(`${API_BASE_URL}/teacher/${id}`, {
      method: 'DELETE',
    })
      .then((res) => res.json())
      .then(() => {
        getData();
      })
      .catch((err) => console.error('Error deleting data:', err));
  };

  return (
    <div className="Teacher-container">
      <div className="button-container-teacher">
        <Link to="/">
          <button className="button-63">Back to Menu</button>
        </Link>
        <Link to="/student">
          <button className="button-63">Student</button>
        </Link>
      </div>
      <div className="content">
        <h2 className="store-teacher-details" style={{ marginTop: '150px', marginLeft: '100px' }}>Teacher Details</h2>
        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label>Name:</label>
            <input
              type="text"
              name="name"
              value={TeacherData.name}
              onChange={handleInputChange}
              required
            />
          </div>
          <div className="form-group">
            <label>Subject:</label>
            <input
              type="text"
              name="subject"
              value={TeacherData.subject}
              onChange={handleInputChange}
              required
            />
          </div>
          <div className="form-group">
            <label>Class:</label>
            <input
              type="text"
              name="class"
              value={TeacherData.class}
              onChange={handleInputChange}
              required
            />
          </div>
          <div className="form-group">
            <p style={{ marginLeft: '50px' }}>
              <button type="submit">Submit</button>
            </p>
          </div>
        </form>
      </div>
      <div style={{ display: 'flex', justifyContent: 'flex-end', padding: '50px 0' }}>
        <h2 className="teacher-details">Teacher details</h2>
        <div className="table-container">
          <table className="student-table gradient-bg" style={{ border: '1px solid #ccc', borderCollapse: 'collapse', margin: '100px 0',marginLeft: '700px', marginTop: '100px', width: '40%', backgroundColor: '#f4f4f4'}}>
            <thead>
              <tr style={{ backgroundColor: '#ddd' }}>
                <td style={{ border: '1px solid #ccc', padding: '15px', textAlign: 'center' }}>TeacherID</td>
                <th style={{ border: '1px solid #ccc', padding: '15px', textAlign: 'center' }}>Name</th>
                <th style={{ border: '1px solid #ccc', padding: '15px', textAlign: 'center' }}>Subject</th>
                <th style={{ border: '1px solid #ccc', padding: '15px', textAlign: 'center' }}>Class</th>
                <th style={{ border: '1px solid #ccc', padding: '15px', textAlign: 'center' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {Array.isArray(data) && data.map((d, i) => (
                <tr key={i} style={{ backgroundColor: i % 2 === 0 ? '#f9f9f9' : '#fff' }}>
                  <td style={{ border: '1px solid #ccc', padding: '15px', textAlign: 'center' }}>{d.id}</td>
                  <td style={{ border: '1px solid #ccc', padding: '15px', textAlign: 'center' }}>{d.name}</td>
                  <td style={{ border: '1px solid #ccc', padding: '15px', textAlign: 'center' }}>{d.subject}</td>
                  <td style={{ border: '1px solid #ccc', padding: '15px', textAlign: 'center' }}>{d.class}</td>
                  <td style={{ border: '1px solid #ccc', padding: '15px', textAlign: 'center' }}>
                    <button className="delete-button" onClick={() => handleDelete(d.id)}>Delete</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

export default Teacher;
