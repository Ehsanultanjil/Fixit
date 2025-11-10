import mongoose from 'mongoose';
import Report from './src/models/Report.js';

const MONGO_URI = process.env.MONGO_URI || 'mongodb://localhost:27017/fixit';

async function checkReports() {
  try {
    await mongoose.connect(MONGO_URI);
    console.log('✅ Connected to MongoDB');
    
    const reports = await Report.find({})
      .select('title status createdAt studentId')
      .sort({ createdAt: -1 });
    
    console.log(`\n📊 Total reports in database: ${reports.length}\n`);
    
    if (reports.length === 0) {
      console.log('⚠️  No reports found in database!');
    } else {
      reports.forEach((r, idx) => {
        console.log(`${idx + 1}. ${r.title}`);
        console.log(`   Status: ${r.status}`);
        console.log(`   Student ID: ${r.studentId}`);
        console.log(`   Created: ${r.createdAt}`);
        console.log('');
      });
    }
    
    // Count by status
    const statusCounts = await Report.aggregate([
      { $group: { _id: '$status', count: { $sum: 1 } } }
    ]);
    
    console.log('📈 Reports by Status:');
    statusCounts.forEach(s => {
      console.log(`   ${s._id}: ${s.count}`);
    });
    
    await mongoose.connection.close();
    console.log('\n✅ Done');
  } catch (error) {
    console.error('❌ Error:', error);
    process.exit(1);
  }
}

checkReports();
