const { CustomWorkflowDAO } = require('./src/db/customWorkflowDAO');

const workflowId = 'miak2rjhyrnk9zu88tn';
console.log(`Testing CustomWorkflowDAO.findById('${workflowId}')...`);

try {
  const result = CustomWorkflowDAO.findById(workflowId);
  if (result) {
    console.log('✅ Found workflow:', {
      id: result.id,
      name: result.name,
      category: result.category,
      contentLength: result.content ? Object.keys(result.content).length : 0
    });
  } else {
    console.log('❌ Workflow not found (returned null)');
  }
} catch (error) {
  console.error('❌ Error:', error.message);
  console.error('Stack:', error.stack);
}
