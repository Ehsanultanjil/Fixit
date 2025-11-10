import mongoose from 'mongoose';
import Report from './src/models/Report.js';
import User from './src/models/User.js';

const MONGO_URI = process.env.MONGO_URI || 'mongodb://localhost:27017/fixit';

async function createTestReports() {
  try {
    await mongoose.connect(MONGO_URI);
    console.log('✅ Connected to MongoDB');
    
    // Find a student user to use as creator
    const student = await User.findOne({ role: 'student' });
    if (!student) {
      console.log('❌ No student found. Please create a student account first.');
      await mongoose.connection.close();
      return;
    }
    
    console.log(`📝 Creating test reports for student: ${student.name} (${student.studentId})`);
    
    const testReports = [
      {
        title: 'Broken projector in Lecture Hall A',
        description: 'The projector in Lecture Hall A is not working. It shows a blue screen when turned on.',
        location: { building: 'Main Building', room: 'LH-A' },
        priority: 'high',
        status: 'pending',
        studentId: student.studentId,
        studentName: student.name,
        createdBy: student._id,
        upvotesCount: 0,
      },
      {
        title: 'WiFi not working in Library',
        description: 'The WiFi connection keeps dropping in the library. Multiple students are affected.',
        location: { building: 'Library', room: 'Study Area' },
        priority: 'medium',
        status: 'in-progress',
        studentId: student.studentId,
        studentName: student.name,
        createdBy: student._id,
        upvotesCount: 3,
        assignedTo: 'ST001',
      },
      {
        title: 'Broken chair in Room 205',
        description: 'One of the chairs in room 205 has a broken leg and is unsafe to sit on.',
        location: { building: 'Science Building', room: '205' },
        priority: 'low',
        status: 'completed',
        studentId: student.studentId,
        studentName: student.name,
        createdBy: student._id,
        upvotesCount: 1,
      },
      {
        title: 'AC not cooling in Computer Lab',
        description: 'The air conditioning in the computer lab is not working properly. The room is very hot.',
        location: { building: 'IT Building', room: 'Computer Lab 1' },
        priority: 'urgent',
        status: 'pending',
        studentId: student.studentId,
        studentName: student.name,
        createdBy: student._id,
        upvotesCount: 5,
      },
      {
        title: 'Water fountain leaking',
        description: 'The water fountain on the 3rd floor is leaking and creating a puddle.',
        location: { building: 'Main Building', room: '3rd Floor Hallway' },
        priority: 'medium',
        status: 'rejected',
        studentId: student.studentId,
        studentName: student.name,
        createdBy: student._id,
        upvotesCount: 0,
        rejectionNote: 'This has been fixed already by maintenance.',
      },
    ];
    
    await Report.deleteMany({}); // Clear existing reports
    const created = await Report.insertMany(testReports);
    
    console.log(`✅ Created ${created.length} test reports:`);
    created.forEach((r, idx) => {
      console.log(`   ${idx + 1}. ${r.title} (${r.status})`);
    });
    
    await mongoose.connection.close();
    console.log('\n✅ Done! You should now see reports in the campus reports page.');
  } catch (error) {
    console.error('❌ Error:', error);
    process.exit(1);
  }
}

createTestReports();
