import React from 'react';
import RequestList from '../components/RequestList.jsx';
export default function ProfessorPage({store,onOpen}){
 return <div className="grid items-start gap-5 xl:grid-cols-2"><RequestList key={'team-'+store.me.id} store={store} scope="team" onOpen={onOpen} compact/><RequestList key={'class-'+store.me.id} store={store} scope="professor" onOpen={onOpen} compact/></div>;
}
